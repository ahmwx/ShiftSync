"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/utils/supabase/client";

const PAGE_SIZE = 10;

const ACTION_OPTIONS = [
  { value: "all", label: "All Events" },
  { value: "invite.created", label: "Invite Created" },
  { value: "invite.revoked", label: "Invite Revoked" },
  { value: "invite.redeemed", label: "Invite Redeemed" },
  { value: "auth.magic_link_requested", label: "Magic Link Requested" },
  { value: "auth.rate_limited", label: "Rate Limited" },
  { value: "passkey.registered", label: "Passkey Registered" },
  { value: "passkey.login_succeeded", label: "Passkey Login OK" },
  { value: "passkey.login_failed", label: "Passkey Login Failed" },
] as const;

interface AuditEventRow {
  readonly id: string;
  readonly action: string;
  readonly target_type: string | null;
  readonly target_id: string | null;
  readonly metadata: Record<string, unknown> | null;
  readonly created_at: string;
}

function actionBadgeClass(action: string): string {
  if (action.includes("failed")) {
    return "border-destructive/30 bg-destructive/10 text-destructive";
  }
  if (action.includes("rate_limited")) {
    return "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  }
  if (action.includes("succeeded") || action.includes("redeemed") || action.includes("registered")) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  }
  return "border-primary/25 bg-primary/10 text-primary";
}

function summarizeMetadata(meta: Record<string, unknown> | null): string {
  if (!meta) return "";
  const entries = Object.entries(meta)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .slice(0, 4)
    .map(([k, v]) => `${k.replaceAll("_", " ")}: ${String(v)}`);
  return entries.join(" · ");
}

export function AuditLogCard() {
  const [supabase] = useState(() => createClient());
  const [events, setEvents] = useState<AuditEventRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState("all");
  const [refreshTick, setRefreshTick] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase
      .from("audit_events")
      .select("id, action, target_type, target_id, metadata, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (actionFilter !== "all") {
      query = query.eq("action", actionFilter);
    }

    query.then(({ data, count, error }) => {
      if (cancelled) return;
      if (error) {
        toast.error("Could not load audit log", { description: error.message });
      } else {
        setEvents((data ?? []) as AuditEventRow[]);
        setTotalCount(count ?? 0);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [actionFilter, page, refreshTick, supabase]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const triggerRefresh = () => {
    setIsLoading(true);
    setRefreshTick((t) => t + 1);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <ScrollText className="size-4 text-primary" />
              Security Audit Log
            </CardTitle>
            <CardDescription className="mt-1">
              Append-only record of invites, magic-link requests, passkey events, and rate limits
              for your institution. Raw IP addresses are never stored. Retention target: 90 days.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter audit events by action"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
                setIsLoading(true);
              }}
              className="border-input bg-background ring-offset-background focus-visible:ring-ring h-8 rounded-md border px-2.5 text-xs focus-visible:ring-2 focus-visible:outline-none"
            >
              {ACTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerRefresh}
              disabled={isLoading}
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border py-8 text-xs text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading audit events...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
            No audit events recorded for this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
            {events.map((row) => {
              const summary = summarizeMetadata(row.metadata);
              const when = new Date(row.created_at).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-card px-4 py-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={actionBadgeClass(row.action)}>
                        {row.action}
                      </Badge>
                      {row.target_type && (
                        <span className="text-[11px] text-muted-foreground">{row.target_type}</span>
                      )}
                    </div>
                    {summary && (
                      <p className="truncate text-[11px] text-muted-foreground">{summary}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {when}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="tabular-nums">
            {totalCount} event{totalCount === 1 ? "" : "s"} · Page {page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === 0 || isLoading}
              onClick={() => {
                setIsLoading(true);
                setPage((p) => Math.max(0, p - 1));
              }}
            >
              <ChevronLeft className="mr-1 size-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages || isLoading}
              onClick={() => {
                setIsLoading(true);
                setPage((p) => p + 1);
              }}
            >
              Next
              <ChevronRight className="ml-1 size-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
