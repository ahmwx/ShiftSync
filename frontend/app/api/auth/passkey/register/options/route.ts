import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";

import { checkRateLimit, verifySameOrigin } from "@/lib/security";
import { getWebAuthnRpConfig, WEBAUTHN_CHALLENGE_TTL_MS } from "@/lib/webauthn";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json(
      { error: "Passkey registration is currently restricted to administrators." },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`passkey_reg_opt:${user.id}`, 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many passkey requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  try {
    const { rpName, rpID } = getWebAuthnRpConfig(req);
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("webauthn_credentials")
      .select("credential_id, transports")
      .eq("user_id", user.id);

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: user.email || user.id,
      userDisplayName: profile.full_name || user.email || "Administrator",
      attestationType: "none",
      excludeCredentials: (existing ?? []).map((cred) => ({
        id: cred.credential_id,
        transports: Array.isArray(cred.transports)
          ? (cred.transports as AuthenticatorTransport[])
          : undefined,
      })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
    });

    const expiresAt = new Date(Date.now() + WEBAUTHN_CHALLENGE_TTL_MS).toISOString();
    const { data: challengeRow, error: chErr } = await admin
      .from("webauthn_challenges")
      .insert({
        challenge: options.challenge,
        user_id: user.id,
        ceremony: "register",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (chErr || !challengeRow) {
      console.error("[passkey/register/options] Challenge insert failed:", chErr?.message);
      return NextResponse.json({ error: "Failed to start passkey setup." }, { status: 500 });
    }

    return NextResponse.json({ options, challengeId: challengeRow.id });
  } catch (err) {
    console.error("[passkey/register/options] Error:", err);
    return NextResponse.json({ error: "Failed to start passkey setup." }, { status: 500 });
  }
}
