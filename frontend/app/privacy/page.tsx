import type { Metadata } from "next";
import Link from "next/link";

import { LegalSection, LegalShell } from "@/components/legal/LegalShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How ShiftSync collects, stores, uses, and deletes institutional and account data.",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      summary="An accurate summary of the data ShiftSync stores, optional operational protections an operator can enable, how records are isolated, and how you can remove them. We do not run ads or sell data."
      lastUpdated="December 31, 2026"
      active="privacy"
    >
      <LegalSection heading="1. Data We Collect and Store">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-medium text-foreground">Account &amp; onboarding information:</strong>{" "}
            email address, display name, assigned role (admin, faculty, or student),
            institution name, and optional role-locked invite tokens (stored as
            SHA-256 hashes only).
          </li>
          <li>
            <strong className="font-medium text-foreground">Authentication &amp; passkeys:</strong>{" "}
            if you register a passkey, ShiftSync stores the public credential key,
            credential identifier, sign counter, supported transports, and your chosen
            device label. Biometric data stays on your device and is never sent to
            ShiftSync. Domain-verified magic links store only your institution&apos;s
            approved email domains.
          </li>
          <li>
            <strong className="font-medium text-foreground">Security audit records:</strong>{" "}
            sensitive events (such as invite actions, sign-in link requests, passkey
            changes, rate-limit triggers, and blocked requests) are recorded in an
            append-only audit log scoped to your institution. IP addresses are hashed
            with SHA-256 before storage — raw IP addresses are never saved in the
            audit log.
          </li>
          <li>
            <strong className="font-medium text-foreground">Scheduling records:</strong>{" "}
            institutional hours, rooms (capacities and tags), faculty names, shift
            windows, load caps, blocked slots, workloads, student batch groups,
            generated timetables, constraint templates, substitute requests, and
            in-app notifications.
          </li>
          <li>
            <strong className="font-medium text-foreground">Optional Google Calendar tokens:</strong>{" "}
            only if you explicitly connect Google Calendar via OAuth in Settings,
            server-side access/refresh tokens are stored so ShiftSync can push and
            update your schedule events.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="2. Browser Storage and Cookies">
        <p>ShiftSync sets only strictly functional cookies and browser storage:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-medium text-foreground">Session cookies:</strong>{" "}
            maintain your signed-in authentication session across pages.
          </li>
          <li>
            <strong className="font-medium text-foreground">Local and session storage:</strong>{" "}
            save your theme/layout preferences, notice dismissal state, and temporary
            timetable caches to reduce redundant database reads. Cached timetable and
            pin entries are cleared when you sign out.
          </li>
        </ul>
        <p>
          ShiftSync does not use advertising cookies or cross-site behavioral
          tracking cookies.
        </p>
      </LegalSection>

      <LegalSection heading="3. How Data Is Used">
        <ul className="list-disc space-y-2 pl-5">
          <li>Authenticate users and enforce role-based portal access.</li>
          <li>
            Send structured scheduling payloads to the Google OR-Tools CP-SAT solver
            service to compute timetables and conflict diagnostics.
          </li>
          <li>
            Power resource heatmaps, substitute requests, and user-initiated exports
            (Excel, PDF, and iCal).
          </li>
          <li>
            Detect abuse, apply request rate limits, and maintain institutional
            security audit visibility.
          </li>
          <li>
            Sync events to Google Calendar or send SMTP email notifications strictly
            when configured and explicitly opted in or triggered by a user.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="4. Tenant Isolation and Security Controls">
        <p>
          Database access is scoped per institution using row-level tenant
          isolation. Privileged operations — such as institution signup bootstrap,
          invite creation and redemption, passkey verification, solver execution,
          email dispatch, OAuth token handling, audit logging, and account deletion —
          run inside server-side route handlers rather than in browser code. No
          software system can guarantee absolute security; overall protection also
          depends on how each deployment manages credentials, HTTPS, and access
          controls.
        </p>
      </LegalSection>

      <LegalSection heading="5. Third-Party and Optional Operational Services">
        <p>
          Depending on how an operator configures a deployment, data may pass through:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            The database and authentication service configured by the deployment
            operator.
          </li>
          <li>
            The Google OR-Tools CP-SAT scheduling engine processing timetable
            generation requests statelessly, without separate persistent storage.
          </li>
          <li>
            <strong className="font-medium text-foreground">Cookie-less web analytics (optional):</strong>{" "}
            when enabled by the operator, aggregate page views, device categories,
            and country-level traffic metrics may be collected without setting
            cookies or tracking individuals across sites.
          </li>
          <li>
            <strong className="font-medium text-foreground">Error &amp; performance monitoring (optional):</strong>{" "}
            when enabled by the operator, technical error reports are captured with
            automatic collection of user identifiers, cookies, HTTP headers, request
            bodies, query parameters, and local stack variables disabled and scrubbed
            before transmission.
          </li>
          <li>
            <strong className="font-medium text-foreground">Bot verification &amp; rate limiting (optional):</strong>{" "}
            when enabled by the operator, sign-in link and registration forms may
            verify requests against an automated-abuse protection service, and
            short-lived shared counters may be stored to enforce rate limits.
          </li>
          <li>
            Google Calendar API (only when a user connects their Google account via
            OAuth) and an SMTP email provider (only when configured and triggered by
            substitute or opt-in notification actions).
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="6. Retention, Export, and Deletion">
        <p>
          Scheduling and account data remain in your institution&apos;s workspace
          until updated or deleted by an authorized administrator. Security audit log
          entries are designed around a 90-day retention window with hashed IP
          addresses only. You can:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Export schedules at any time as Excel (.xlsx), PDF, or iCal (.ics).</li>
          <li>
            Revoke passkeys, invite links, or Google Calendar connections directly in{" "}
            <strong className="font-medium text-foreground">Settings</strong>.
          </li>
          <li>
            Permanently delete your institution workspace and associated accounts in{" "}
            <strong className="font-medium text-foreground">Settings → Danger Zone</strong>.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="7. Self-Hosted Deployments">
        <p>
          Because ShiftSync is MIT-licensed software that institutions can self-host,
          any operator running its own copy acts as the controller of the data stored
          in that deployment and should publish its own contact email, hosting
          region, enabled optional services, and jurisdiction details if serving
          external users.
        </p>
      </LegalSection>

      <LegalSection heading="8. Policy Updates and Contact">
        <p>
          Updates to this policy will appear here with a revised &ldquo;Last
          updated&rdquo; date. You can also review our{" "}
          <Link href="/terms" className="font-medium text-foreground underline underline-offset-4">
            Terms of Service
          </Link>{" "}
          or reach out through your deployment operator&apos;s designated support
          channel. Never include private keys, student records, or account details
          in public channels.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
