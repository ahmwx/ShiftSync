import { checkRateLimit } from "@/lib/security";

export interface RateLimitResult {
  readonly ok: boolean;
  readonly retryAfterSec: number;
  readonly source: "redis" | "memory";
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url, token };
}

/**
 * Distributed fixed/sliding-window rate limiter backed by Upstash Redis REST API
 * when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are configured.
 * Falls back transparently to the process-local in-memory limiter in local dev
 * or if the remote store is transiently unreachable.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const cfg = getUpstashConfig();
  if (!cfg) {
    const local = checkRateLimit(key, limit, windowMs);
    return { ...local, source: "memory" };
  }

  const redisKey = `shiftsync:rl:${key}`;
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, String(windowMs), "NX"],
        ["PTTL", redisKey],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });

    if (!res.ok) {
      throw new Error(`Upstash REST returned ${res.status}`);
    }

    const payload = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    const count = Number(payload?.[0]?.result ?? 0);
    const ttlMs = Number(payload?.[2]?.result ?? windowMs);

    if (!Number.isFinite(count) || count <= 0) {
      throw new Error("Invalid Redis counter response");
    }

    if (count > limit) {
      return {
        ok: false,
        retryAfterSec: Math.max(1, Math.ceil(Math.max(1000, ttlMs) / 1000)),
        source: "redis",
      };
    }

    return { ok: true, retryAfterSec: 0, source: "redis" };
  } catch (err) {
    console.warn(
      "[rate-limit] Distributed store unavailable; falling back to local limiter:",
      err instanceof Error ? err.message : String(err)
    );
    const local = checkRateLimit(key, limit, windowMs);
    return { ...local, source: "memory" };
  }
}
