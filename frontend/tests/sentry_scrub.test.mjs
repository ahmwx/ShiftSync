import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubSentryEvent } from "../lib/sentry-scrub.ts";

test("scrubSentryEvent strips user, body, cookies, and sensitive headers", () => {
  const event = {
    message: "Unhandled error",
    user: { id: "u-1", email: "faculty@college.edu" },
    request: {
      url: "https://app.example.edu/api/generate",
      data: { faculty: [{ name: "Dr. Sharma" }] },
      cookies: { sb: "secret" },
      headers: {
        Authorization: "Bearer secret",
        Cookie: "sb=secret",
        "Set-Cookie": "sb=new",
        "X-API-Key": "k-1",
        "Content-Type": "application/json",
      },
    },
  };

  const cleaned = scrubSentryEvent(event);
  assert.equal("user" in cleaned, false);
  assert.equal("data" in cleaned.request, false);
  assert.equal("cookies" in cleaned.request, false);
  assert.deepEqual(cleaned.request.headers, { "Content-Type": "application/json" });
});

test("scrubSentryEvent handles minimal events safely", () => {
  const event = { message: "simple" };
  assert.deepEqual(scrubSentryEvent(event), { message: "simple" });
});
