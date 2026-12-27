import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";

import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";
import { getWebAuthnRpConfig, WEBAUTHN_CHALLENGE_TTL_MS } from "@/lib/webauthn";
import { createAdminClient } from "@/utils/supabase/admin";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`passkey_login_opt:${ip}`, 15, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many passkey sign-in attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  try {
    const { rpID } = getWebAuthnRpConfig(req);
    const admin = createAdminClient();

    // Discoverable passkey authentication (no email enumeration possible)
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "preferred",
    });

    const expiresAt = new Date(Date.now() + WEBAUTHN_CHALLENGE_TTL_MS).toISOString();
    const { data: challengeRow, error: chErr } = await admin
      .from("webauthn_challenges")
      .insert({
        challenge: options.challenge,
        ceremony: "authenticate",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (chErr || !challengeRow) {
      console.error("[passkey/login/options] Challenge insert failed:", chErr?.message);
      return NextResponse.json({ error: "Failed to start passkey sign-in." }, { status: 500 });
    }

    return NextResponse.json({ options, challengeId: challengeRow.id });
  } catch (err) {
    console.error("[passkey/login/options] Error:", err);
    return NextResponse.json({ error: "Failed to start passkey sign-in." }, { status: 500 });
  }
}
