import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";
import { base64UrlToUint8, getWebAuthnRpConfig } from "@/lib/webauthn";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const VerifyLoginSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge identifier."),
  response: z.record(z.string(), z.unknown()),
});

function getHomeForRole(role: string | null | undefined): string {
  if (role === "faculty") return "/dashboard/faculty";
  if (role === "student") return "/dashboard/student";
  return "/dashboard";
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`passkey_login_verify:${ip}`, 15, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many passkey sign-in attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = VerifyLoginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid passkey sign-in payload." }, { status: 400 });
  }

  const admin = createAdminClient();
  const assertion = parsed.data.response as unknown as AuthenticationResponseJSON;

  try {
    // Atomically consume single-use challenge
    const { data: chRow, error: chErr } = await admin
      .from("webauthn_challenges")
      .delete()
      .eq("id", parsed.data.challengeId)
      .eq("ceremony", "authenticate")
      .select("challenge, expires_at")
      .maybeSingle();

    if (chErr || !chRow) {
      return NextResponse.json({ error: "Sign-in challenge not found or expired." }, { status: 400 });
    }
    if (new Date(chRow.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "Sign-in challenge has expired. Try again." }, { status: 400 });
    }

    const { data: cred, error: credErr } = await admin
      .from("webauthn_credentials")
      .select("id, user_id, credential_id, public_key, counter, transports")
      .eq("credential_id", assertion.id)
      .maybeSingle();

    if (credErr || !cred) {
      return NextResponse.json({ error: "Passkey not recognized." }, { status: 401 });
    }

    const { rpID, expectedOrigin } = getWebAuthnRpConfig(req);
    const verification = await verifyAuthenticationResponse({
      response: assertion,
      expectedChallenge: chRow.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      credential: {
        id: cred.credential_id,
        publicKey: base64UrlToUint8(cred.public_key),
        counter: Number(cred.counter),
        transports: Array.isArray(cred.transports)
          ? (cred.transports as AuthenticatorTransport[])
          : undefined,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      void logAuditEvent({
        action: "passkey.login_failed",
        actorId: cred.user_id,
        targetType: "webauthn_credential",
        targetId: cred.id,
        req,
      });
      return NextResponse.json({ error: "Passkey verification failed." }, { status: 401 });
    }

    // Persist updated signature counter and last_used_at timestamp
    await admin
      .from("webauthn_credentials")
      .update({
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", cred.id);

    const { data: authUser, error: userErr } = await admin.auth.admin.getUserById(cred.user_id);
    const email = authUser?.user?.email;
    if (userErr || !email) {
      return NextResponse.json({ error: "Account not found." }, { status: 401 });
    }

    // Mint a real verified session cookie via server-side magiclink token hash
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      console.error("[passkey/login/verify] generateLink failed:", linkErr?.message);
      return NextResponse.json({ error: "Could not complete passkey sign-in." }, { status: 500 });
    }

    const supabase = await createClient();
    const { error: otpErr } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: "magiclink",
    });

    if (otpErr) {
      console.error("[passkey/login/verify] verifyOtp failed:", otpErr.message);
      return NextResponse.json({ error: "Could not establish session." }, { status: 500 });
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("role, institution_id")
      .eq("id", cred.user_id)
      .maybeSingle();

    void logAuditEvent({
      action: "passkey.login_succeeded",
      institutionId: profile?.institution_id ?? null,
      actorId: cred.user_id,
      targetType: "webauthn_credential",
      targetId: cred.id,
      req,
    });

    return NextResponse.json({
      verified: true,
      redirectTo: getHomeForRole(profile?.role),
    });
  } catch (err) {
    console.error("[passkey/login/verify] Error:", err);
    return NextResponse.json({ error: "Passkey verification failed." }, { status: 401 });
  }
}
