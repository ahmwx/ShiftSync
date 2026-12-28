import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { extractEmailDomain, isPublicFreeMailDomain } from "@/lib/domains";
import { getClientIp, verifySameOrigin } from "@/lib/security";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { logAuditEvent } from "@/lib/audit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const MagicLinkSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  turnstileToken: z.string().max(2048).optional(),
});

const GENERIC_RESPONSE = {
  success: true,
  message:
    "If your institutional email is enabled for passwordless sign-in, a sign-in link has been sent to your inbox.",
} as const;

function resolveRedirectOrigin(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const origin = req.headers.get("origin");
  if (origin) return origin.replace(/\/+$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : "";
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRate = await checkDistributedRateLimit(`magic_link_ip:${ip}`, 5, 60_000);
  if (!ipRate.ok) {
    void logAuditEvent({
      action: "auth.rate_limited",
      req,
      metadata: { route: "magic-link", scope: "ip" },
    });
    return NextResponse.json(
      { error: "Too many sign-in link requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSec) } }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = MagicLinkSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message ?? "Please enter a valid email address.";
    return NextResponse.json({ error: firstErr }, { status: 400 });
  }

  const botCheck = await verifyTurnstileToken({
    token: parsed.data.turnstileToken,
    expectedAction: "magic_link",
    clientIp: ip,
  });
  if (!botCheck.ok) {
    void logAuditEvent({
      action: "security.forbidden",
      req,
      metadata: { route: "magic-link", reason: botCheck.reason ?? "verification_failed" },
    });
    return NextResponse.json(
      { error: "Bot verification failed. Please complete the check and try again." },
      { status: 403 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const emailRate = await checkDistributedRateLimit(`magic_link_email:${email}`, 3, 300_000);
  if (!emailRate.ok) {
    return NextResponse.json(
      { error: "Please wait a few minutes before requesting another sign-in link." },
      { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSec) } }
    );
  }

  try {
    const domain = extractEmailDomain(email);
    if (!domain || isPublicFreeMailDomain(domain)) {
      return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
    }

    // Service-role-only lookup avoids exposing institution domains to anonymous callers.
    const admin = createAdminClient();
    const { data: matchedInst, error: lookupError } = await admin.rpc(
      "lookup_magic_link_institution",
      { p_domain: domain }
    );

    if (lookupError) {
      console.error("[auth/magic-link] Domain lookup error:", lookupError.message);
      return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
    }

    if (!matchedInst) {
      return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
    }

    // Send OTP via SSR client so the PKCE code verifier cookie is stored for /auth/callback.
    // shouldCreateUser: false guarantees magic links never bypass role-locked invites.
    const supabase = await createClient();
    const origin = resolveRedirectOrigin(req);
    const emailRedirectTo = origin ? `${origin}/auth/callback?next=/dashboard` : undefined;

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo,
      },
    });

    if (otpError) {
      console.error("[auth/magic-link] OTP dispatch error:", otpError.message);
    } else {
      const inst = matchedInst as { id?: string } | null;
      void logAuditEvent({
        action: "auth.magic_link_requested",
        institutionId: inst?.id ?? null,
        req,
        metadata: { domain },
      });
    }

    return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
  } catch (err) {
    console.error("[auth/magic-link] Unexpected error:", err);
    return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
  }
}
