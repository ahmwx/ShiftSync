import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { z } from "zod";

import { checkRateLimit, verifySameOrigin } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";
import {
  getWebAuthnRpConfig,
  PasskeyDeviceNameSchema,
  uint8ToBase64Url,
} from "@/lib/webauthn";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const VerifySchema = z.object({
  challengeId: z.string().uuid("Invalid challenge identifier."),
  deviceName: PasskeyDeviceNameSchema.optional(),
  response: z.record(z.string(), z.unknown()),
});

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
    .select("role, institution_id")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json(
      { error: "Passkey registration is currently restricted to administrators." },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`passkey_reg_verify:${user.id}`, 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = VerifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid passkey verification payload." }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    // Consume challenge atomically (single-use)
    const { data: chRow, error: chErr } = await admin
      .from("webauthn_challenges")
      .delete()
      .eq("id", parsed.data.challengeId)
      .eq("user_id", user.id)
      .eq("ceremony", "register")
      .select("challenge, expires_at")
      .maybeSingle();

    if (chErr || !chRow) {
      return NextResponse.json({ error: "Passkey challenge not found or expired." }, { status: 400 });
    }
    if (new Date(chRow.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "Passkey challenge has expired. Try again." }, { status: 400 });
    }

    const { rpID, expectedOrigin } = getWebAuthnRpConfig(req);
    const verification = await verifyRegistrationResponse({
      response: parsed.data.response as unknown as RegistrationResponseJSON,
      expectedChallenge: chRow.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: "Passkey verification failed." }, { status: 400 });
    }

    const { credential, credentialDeviceType, credentialBackedUp } =
      verification.registrationInfo;

    const deviceName = parsed.data.deviceName ?? "Passkey";
    const { data: saved, error: insertErr } = await admin
      .from("webauthn_credentials")
      .insert({
        user_id: user.id,
        credential_id: credential.id,
        public_key: uint8ToBase64Url(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports ?? [],
        device_type: credentialDeviceType,
        backed_up: credentialBackedUp,
        device_name: deviceName,
      })
      .select("id, device_name, device_type, backed_up, created_at, last_used_at")
      .single();

    if (insertErr || !saved) {
      console.error("[passkey/register/verify] Insert error:", insertErr?.message);
      const status = insertErr?.message?.includes("duplicate") ? 409 : 500;
      return NextResponse.json(
        { error: status === 409 ? "This passkey is already registered." : "Failed to save passkey." },
        { status }
      );
    }

    void logAuditEvent({
      action: "passkey.registered",
      institutionId: profile.institution_id ?? null,
      actorId: user.id,
      targetType: "webauthn_credential",
      targetId: saved.id,
      req,
      metadata: { device_name: deviceName, backed_up: credentialBackedUp },
    });

    return NextResponse.json({ verified: true, credential: saved }, { status: 201 });
  } catch (err) {
    console.error("[passkey/register/verify] Error:", err);
    return NextResponse.json({ error: "Passkey verification failed." }, { status: 400 });
  }
}
