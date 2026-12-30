# Async Solver Jobs Queue Design

> **Status:** Design Specification (Phase F.3) — ready to implement when multi-tenant solve latency or serverless request timeouts require background execution.

## 1. Why This Is Needed

Today, `POST /api/generate` holds a single HTTP request open with a 120-second timeout while waiting for `POST /api/v1/generate` to finish running Google OR-Tools CP-SAT. This works well locally and on long-lived containers, but creates three scaling risks in multi-tenant production:

1. **Gateway timeouts:** Serverless/edge proxies commonly terminate HTTP requests after 10–60 seconds, cutting off valid solves that finish in the background without publishing their result.
2. **Thread/slot saturation:** Simultaneous solves across institutions hit `_solve_semaphore` (`SOLVER_MAX_CONCURRENT`, default `2`) and immediately receive HTTP `429` instead of waiting smoothly in a fair queue.
3. **Browser resilience:** Closing or refreshing the admin tab loses the in-flight response even if the solver succeeds.

The existing `SHA-256` solver cache (Phase F.2) already eliminates redundant CPU for identical re-runs. An async `solver_jobs` queue handles the remaining case: **unique, long-running solves under concurrent multi-tenant load**.

---

## 2. Job Lifecycle

```mermaid
stateDiagram-v2
    [*] --> queued: POST /api/generate (cache miss)
    queued --> running: Worker claims row (SKIP LOCKED)
    running --> completed: publish_generated_timetable RPC
    running --> failed: INFEASIBLE / TIMEOUT / error
    running --> queued: Lease expired (worker crash recovery)
    queued --> cancelled: Admin cancels before claim
    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

- **`completed`:** Result stored in `generated_timetables` via the existing atomic `publish_generated_timetable` RPC; `solver_jobs.timetable_id` points to the published row.
- **`failed`:** Full `diagnosis`, `conflict_core`, and `progress_log` persisted into `generated_timetables` (`status = 'failed'`) and referenced via `solver_jobs.error_message` / `error_detail`.
- **`queued → running` crash recovery:** A periodic reaper resets rows stuck in `running` past `lease_expires_at` back to `queued` (up to `max_attempts = 2`), preventing orphaned jobs if a worker restarts mid-solve.

---

## 3. Proposed Schema (`public.solver_jobs`)

Follows the same tenant-isolation and least-privilege patterns used by `institution_invites` and `audit_events`.

```sql
create table public.solver_jobs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  requested_by uuid references auth.users(id) on delete set null,
  status text not null check (status in ('queued', 'running', 'completed', 'failed', 'cancelled')),
  payload_hash text not null,              -- SHA-256 digest matching Phase F.2 cache key
  payload jsonb not null,                  -- Cleared after completion/failure to save storage
  attempts int not null default 0 check (attempts >= 0 and attempts <= 5),
  max_attempts int not null default 2 check (max_attempts >= 1 and max_attempts <= 5),
  timetable_id uuid references public.generated_timetables(id) on delete set null,
  error_code text,                         -- 'INFEASIBLE' | 'TIMEOUT' | 'MODEL_INVALID' | 'INTERNAL_ERROR'
  error_message text,
  progress_log jsonb not null default '[]'::jsonb,
  lease_owner text,
  lease_expires_at timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

-- Fast FIFO claim index for workers
create index solver_jobs_queued_idx
  on public.solver_jobs (created_at asc)
  where status = 'queued';

-- Per-institution dashboard status queries and active-job caps
create index solver_jobs_inst_status_idx
  on public.solver_jobs (institution_id, status, created_at desc);

-- Deduplicate identical in-flight requests per institution
create unique index solver_jobs_inflight_dedup_idx
  on public.solver_jobs (institution_id, payload_hash)
  where status in ('queued', 'running');

alter table public.solver_jobs enable row level security;

-- Admins may read only their own institution's job status
create policy "Admins select own institution solver jobs"
  on public.solver_jobs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
        and p.institution_id = solver_jobs.institution_id
    )
  );

-- No INSERT/UPDATE/DELETE policies for authenticated/anon clients;
-- all mutations run server-side via service_role.
```

### Retention & Payload Hygiene

- Once a job reaches `completed`, `failed`, or `cancelled`, set `payload = '{}'::jsonb` so raw institutional constraints are not duplicated beyond `generated_timetables`.
- Add a `service_role`-only cleanup RPC (`prune_old_solver_jobs(p_days int default 7)`) to remove finished job rows after 7 days (the published schedule itself remains in `generated_timetables`).

---

## 4. API & Worker Contract

### Enqueue (`POST /api/generate`)

1. Authenticate caller, confirm `role = 'admin'`, verify same-origin, and enforce distributed rate limit (`checkDistributedRateLimit`).
2. Check **per-institution concurrency cap** (e.g., max `1`–`2` active `queued`/`running` jobs) to prevent noisy-neighbor starvation.
3. Compute canonical `payload_hash` (SHA-256).
   - **Cache-hit fast path:** If the solver backend confirms an F.2 cache hit, publish immediately and return HTTP `200` with no queue delay.
   - **In-flight dedup:** If an identical `(institution_id, payload_hash)` job is already `queued` or `running`, return HTTP `202` with the existing `job_id`.
4. Otherwise insert a `queued` row (server-side) and return:
   ```json
   { "job_id": "uuid", "status": "queued", "poll_url": "/api/jobs/uuid" }
   ```
   with HTTP `202 Accepted`.

### Poll Status (`GET /api/jobs/[id]`)

- Authenticated admin only; enforces `institution_id` match (returns `404` on cross-tenant lookups).
- Returns `{ id, status, timetable_id, error_code, error_message, progress_log, created_at, started_at, completed_at }` (never returns `payload` or `lease_owner`).
- Client polls with gentle backoff (`1.5s → 2s → 3s`, capped at `5s`) and automatically stops on terminal state (`completed` / `failed` / `cancelled`).
- Optional future upgrade: replace polling with an SSE stream or database row-change subscription once job volume justifies it.

### Worker Loop (Python Solver Service)

A lightweight background task claims one job at a time using `FOR UPDATE SKIP LOCKED`:

```sql
update public.solver_jobs
set
  status = 'running',
  attempts = attempts + 1,
  lease_owner = $1,
  lease_expires_at = now() + interval '3 minutes',
  started_at = coalesce(started_at, now())
where id = (
  select id
  from public.solver_jobs
  where status = 'queued'
  order by created_at asc
  for update skip locked
  limit 1
)
returning id, institution_id, payload, payload_hash;
```

- Executes `TimetableEngine(data=payload).generate()` inside a worker threadpool bounded by `SOLVER_MAX_CONCURRENT`.
- On success, publishes atomically through `publish_generated_timetable` and clears `payload`.
- On `INFEASIBLE` / `TIMEOUT` / `MODEL_INVALID`, writes failure diagnostics and sets `status = 'failed'`.
- Emits `solver.rate_limited` / failure metadata to the existing `audit_events` log without raw payloads or PII.

---

## 5. Rollout Strategy

Keep the change zero-risk and reversible behind a single env flag (`ASYNC_SOLVER_JOBS_ENABLED`, default `false`):

1. **Migration:** Apply `solver_jobs` SQL migration and verify strict RLS policies.
2. **Backend worker:** Start the bounded polling loop only when `ASYNC_SOLVER_JOBS_ENABLED=true`.
3. **Dual-mode route:** Keep the current synchronous path as fallback while testing `202` enqueue + `/api/jobs/[id]` polling end-to-end.
4. **UI polish:** Persist active `job_id` in `sessionStorage` so refreshing `/dashboard` resumes progress display seamlessly.
5. **Default on:** Flip `ASYNC_SOLVER_JOBS_ENABLED=true` once production traffic or hosting timeout limits make synchronous requests risky.

---

## 6. Out of Scope for This Phase

- External message brokers (not needed below hundreds of concurrent solves per minute — Postgres `SKIP LOCKED` keeps infrastructure minimal and free-tier friendly).
- Distributed multi-region caching beyond the existing Phase F.2 in-memory LRU/TTL cache and Phase D.3 shared rate limiter.
