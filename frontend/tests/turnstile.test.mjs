import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseAllowedHostnames,
  verifyTurnstileToken,
} from "../lib/turnstile.ts";

function mockJsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("parseAllowedHostnames trims, lowercases, and drops empty entries", () => {
  const set = parseAllowedHostnames(" Shiftsync.App , app.shiftsync.edu, , ");
  assert.deepEqual([...set], ["shiftsync.app", "app.shiftsync.edu"]);
  assert.equal(parseAllowedHostnames("").size, 0);
  assert.equal(parseAllowedHostnames(undefined).size, 0);
});

test("verifyTurnstileToken skips cleanly when no secret is configured", async () => {
  let called = false;
  const result = await verifyTurnstileToken({
    token: "",
    expectedAction: "magic_link",
    secret: "",
    allowedHostnames: "",
    fetchImpl: async () => {
      called = true;
      return mockJsonResponse({ success: true });
    },
  });
  assert.deepEqual(result, { ok: true, skipped: true });
  assert.equal(called, false);
});

test("verifyTurnstileToken fails closed on invalid token, action, or missing hostnames", async () => {
  const missingToken = await verifyTurnstileToken({
    token: "",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "app.example.edu",
  });
  assert.deepEqual(missingToken, { ok: false, skipped: false, reason: "invalid_token" });

  const oversized = await verifyTurnstileToken({
    token: "x".repeat(2049),
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "app.example.edu",
  });
  assert.deepEqual(oversized, { ok: false, skipped: false, reason: "invalid_token" });

  const badAction = await verifyTurnstileToken({
    token: "valid-token",
    expectedAction: "bad action!",
    secret: "test-secret",
    allowedHostnames: "app.example.edu",
  });
  assert.deepEqual(badAction, { ok: false, skipped: false, reason: "invalid_action" });

  const noHosts = await verifyTurnstileToken({
    token: "valid-token",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "  , ",
  });
  assert.deepEqual(noHosts, { ok: false, skipped: false, reason: "missing_hostnames" });
});

test("verifyTurnstileToken validates canonical siteverify payload fields", async () => {
  let capturedUrl = "";
  let capturedBody = "";

  const ok = await verifyTurnstileToken({
    token: "fresh-token",
    expectedAction: "magic_link",
    clientIp: "203.0.113.10",
    secret: "test-secret",
    allowedHostnames: "shiftsync.example.edu",
    fetchImpl: async (url, init) => {
      capturedUrl = String(url);
      capturedBody = String(init?.body ?? "");
      return mockJsonResponse({
        success: true,
        action: "magic_link",
        hostname: "ShiftSync.Example.EDU",
      });
    },
  });
  assert.deepEqual(ok, { ok: true, skipped: false });
  assert.equal(capturedUrl, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  assert.match(capturedBody, /secret=test-secret/);
  assert.match(capturedBody, /response=fresh-token/);
  assert.match(capturedBody, /remoteip=203\.0\.113\.10/);

  const actionMismatch = await verifyTurnstileToken({
    token: "fresh-token",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "shiftsync.example.edu",
    fetchImpl: async () =>
      mockJsonResponse({
        success: true,
        action: "magic_link",
        hostname: "shiftsync.example.edu",
      }),
  });
  assert.deepEqual(actionMismatch, { ok: false, skipped: false, reason: "action_mismatch" });

  const hostMismatch = await verifyTurnstileToken({
    token: "fresh-token",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "shiftsync.example.edu",
    fetchImpl: async () =>
      mockJsonResponse({
        success: true,
        action: "register",
        hostname: "evil.example.com",
      }),
  });
  assert.deepEqual(hostMismatch, { ok: false, skipped: false, reason: "hostname_mismatch" });

  const unsuccessful = await verifyTurnstileToken({
    token: "replayed-token",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "shiftsync.example.edu",
    fetchImpl: async () => mockJsonResponse({ success: false }),
  });
  assert.deepEqual(unsuccessful, { ok: false, skipped: false, reason: "verification_failed" });

  const httpError = await verifyTurnstileToken({
    token: "fresh-token",
    expectedAction: "register",
    secret: "test-secret",
    allowedHostnames: "shiftsync.example.edu",
    fetchImpl: async () => mockJsonResponse({ error: "boom" }, 502),
  });
  assert.deepEqual(httpError, { ok: false, skipped: false, reason: "upstream_error" });
});
