import * as Sentry from "@sentry/nextjs";
import { PRIVACY_SAFE_DATA_COLLECTION, scrubSentryEvent } from "@/lib/sentry-scrub";

const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    dataCollection: PRIVACY_SAFE_DATA_COLLECTION,
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeSend: (event) => scrubSentryEvent(event),
  });
}
