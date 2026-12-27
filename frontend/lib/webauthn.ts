import { type NextRequest } from "next/server";
import { z } from "zod";

export const WEBAUTHN_RP_NAME = "ShiftSync";
export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;

export const PasskeyDeviceNameSchema = z
  .string()
  .trim()
  .min(1, "Device name is required.")
  .max(80, "Device name must be 80 characters or fewer.")
  .default("Passkey");

export function getWebAuthnRpConfig(req: NextRequest): {
  rpName: string;
  rpID: string;
  expectedOrigin: string;
} {
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
  const originHeader = req.headers.get("origin");
  const hostHeader = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const protoHeader = req.headers.get("x-forwarded-proto") ?? "http";

  const rawOrigin =
    configured?.replace(/\/+$/, "") ||
    originHeader?.replace(/\/+$/, "") ||
    (hostHeader ? `${protoHeader}://${hostHeader}` : "http://localhost:3000");

  let expectedOrigin = "http://localhost:3000";
  let rpID = "localhost";
  try {
    const parsed = new URL(rawOrigin);
    expectedOrigin = parsed.origin;
    rpID = parsed.hostname;
  } catch {
    // Fallback to localhost defaults
  }

  return {
    rpName: WEBAUTHN_RP_NAME,
    rpID,
    expectedOrigin,
  };
}

export function uint8ToBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export function base64UrlToUint8(value: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(value, "base64url");
  const out = new Uint8Array(new ArrayBuffer(buf.byteLength));
  out.set(buf);
  return out;
}
