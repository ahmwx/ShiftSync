import { createHash } from "node:crypto";
import { type NextRequest } from "next/server";
import { getClientIp } from "@/lib/security";
import { createAdminClient } from "@/utils/supabase/admin";

export type AuditAction =
  | "invite.created"
  | "invite.revoked"
  | "invite.redeemed"
  | "auth.magic_link_requested"
  | "auth.rate_limited"
  | "passkey.registered"
  | "passkey.login_succeeded"
  | "passkey.login_failed"
  | "timetable.published"
  | "timetable.deleted"
  | "account.deleted"
  | "solver.rate_limited"
  | "security.forbidden";

export interface AuditEventInput {
  readonly action: AuditAction;
  readonly institutionId?: string | null;
  readonly actorId?: string | null;
  readonly targetType?: string | null;
  readonly targetId?: string | null;
  readonly req?: NextRequest;
  readonly metadata?: Record<string, string | number | boolean | null>;
}

/** Hash IP addresses with SHA-256 (optionally salted via AUDIT_IP_SALT) so raw IPs are never stored. */
export function hashIpAddress(rawIp: string | null | undefined): string | null {
  const trimmed = rawIp?.trim();
  if (!trimmed || trimmed === "unknown") return null;
  const salt = process.env.AUDIT_IP_SALT ?? "";
  return createHash("sha256").update(`${salt}:${trimmed}`, "utf8").digest("hex");
}

/**
 * Best-effort append-only server-side audit logger.
 * Never throws so primary auth or API requests are unaffected by logging hiccups.
 */
export async function logAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    const admin = createAdminClient();
    const ipHash = input.req ? hashIpAddress(getClientIp(input.req)) : null;

    const { error } = await admin.from("audit_events").insert({
      institution_id: input.institutionId ?? null,
      actor_id: input.actorId ?? null,
      action: input.action,
      target_type: input.targetType ?? null,
      target_id: input.targetId ?? null,
      ip_hash: ipHash,
      metadata: input.metadata ?? {},
    });

    if (error) {
      console.error("[audit] Failed to record event:", input.action, error.message);
    }
  } catch (err) {
    console.error("[audit] Unexpected logging error:", input.action, err);
  }
}
