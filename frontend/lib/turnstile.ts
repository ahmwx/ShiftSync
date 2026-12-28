const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_TOKEN_LENGTH = 2048;
const ACTION_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

export interface TurnstileVerifyOptions {
  readonly token: unknown;
  readonly expectedAction: string;
  readonly clientIp?: string | null;
  readonly secret?: string;
  readonly allowedHostnames?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface TurnstileVerifyResult {
  readonly ok: boolean;
  readonly skipped: boolean;
  readonly reason?:
    | "invalid_token"
    | "invalid_action"
    | "missing_hostnames"
    | "upstream_error"
    | "verification_failed"
    | "action_mismatch"
    | "hostname_mismatch";
}

interface SiteverifyPayload {
  success?: unknown;
  action?: unknown;
  hostname?: unknown;
}

export function getTurnstileSecret(): string {
  return (
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
    process.env.TURNSTILE_SECRET?.trim() ||
    ""
  );
}

export function isTurnstileConfigured(): boolean {
  return getTurnstileSecret().length > 0;
}

export function parseAllowedHostnames(raw: string | undefined): Set<string> {
  const hostnames = new Set<string>();
  if (!raw) return hostnames;
  for (const part of raw.split(",")) {
    const cleaned = part.trim().toLowerCase();
    if (cleaned) hostnames.add(cleaned);
  }
  return hostnames;
}

/**
 * Canonical server-side Turnstile Siteverify check.
 * Skips cleanly when no server secret is configured so local dev works without keys.
 * Fails closed whenever a secret is set and validation cannot be proven.
 */
export async function verifyTurnstileToken(
  options: TurnstileVerifyOptions
): Promise<TurnstileVerifyResult> {
  const secret =
    options.secret !== undefined ? options.secret.trim() : getTurnstileSecret();

  if (!secret) {
    return { ok: true, skipped: true };
  }

  if (!ACTION_PATTERN.test(options.expectedAction)) {
    return { ok: false, skipped: false, reason: "invalid_action" };
  }

  const token = options.token;
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, skipped: false, reason: "invalid_token" };
  }

  const rawHostnames =
    options.allowedHostnames !== undefined
      ? options.allowedHostnames
      : process.env.TURNSTILE_HOSTNAMES;
  const expectedHostnames = parseAllowedHostnames(rawHostnames);
  if (expectedHostnames.size === 0) {
    console.error("[turnstile] TURNSTILE_HOSTNAMES is required when Turnstile secret is set.");
    return { ok: false, skipped: false, reason: "missing_hostnames" };
  }

  const form = new URLSearchParams({
    secret,
    response: token,
  });

  const ip = options.clientIp?.trim();
  if (ip && ip !== "unknown") {
    form.set("remoteip", ip);
  }

  const fetcher = options.fetchImpl ?? fetch;
  let payload: SiteverifyPayload;
  try {
    const response = await fetcher(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: form,
    });
    if (!response.ok) {
      return { ok: false, skipped: false, reason: "upstream_error" };
    }
    payload = (await response.json()) as SiteverifyPayload;
  } catch {
    return { ok: false, skipped: false, reason: "upstream_error" };
  }

  if (payload.success !== true) {
    return { ok: false, skipped: false, reason: "verification_failed" };
  }
  if (payload.action !== options.expectedAction) {
    return { ok: false, skipped: false, reason: "action_mismatch" };
  }
  const hostname =
    typeof payload.hostname === "string" ? payload.hostname.trim().toLowerCase() : "";
  if (!hostname || !expectedHostnames.has(hostname)) {
    return { ok: false, skipped: false, reason: "hostname_mismatch" };
  }

  return { ok: true, skipped: false };
}
