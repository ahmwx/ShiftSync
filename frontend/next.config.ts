import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const turnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
const turnstileOrigin = turnstileEnabled ? " https://challenges.cloudflare.com" : "";
const cfAnalyticsEnabled = Boolean(process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN?.trim());
const cfAnalyticsScriptOrigin = cfAnalyticsEnabled ? " https://static.cloudflareinsights.com" : "";
const cfAnalyticsConnectOrigin = cfAnalyticsEnabled ? " https://cloudflareinsights.com" : "";

let sentryConnectOrigin = "";
const rawSentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
if (rawSentryDsn) {
  try {
    sentryConnectOrigin = ` ${new URL(rawSentryDsn).origin}`;
  } catch {
    sentryConnectOrigin = "";
  }
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}${turnstileOrigin}${cfAnalyticsScriptOrigin}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://api.dicebear.com https://lh3.googleusercontent.com",
      "font-src 'self' data:",
      `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.googleapis.com${turnstileOrigin}${cfAnalyticsConnectOrigin}${sentryConnectOrigin}`,
      ...(turnstileEnabled ? ["frame-src 'self' https://challenges.cloudflare.com"] : []),
      "form-action 'self'",
    ].join("; "),
  },
];

const publicHtmlCacheHeaders = [
  {
    key: "Cache-Control",
    value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
  },
];

const publicMetaCacheHeaders = [
  {
    key: "Cache-Control",
    value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    // Silence the multi-lockfile workspace root warning
    root: __dirname,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      { source: "/", headers: publicHtmlCacheHeaders },
      { source: "/docs", headers: publicHtmlCacheHeaders },
      { source: "/terms", headers: publicHtmlCacheHeaders },
      { source: "/privacy", headers: publicHtmlCacheHeaders },
      { source: "/llms.txt", headers: publicMetaCacheHeaders },
      { source: "/robots.txt", headers: publicMetaCacheHeaders },
      { source: "/sitemap.xml", headers: publicMetaCacheHeaders },
      { source: "/.well-known/security.txt", headers: publicMetaCacheHeaders },
    ];
  },
};

export default nextConfig;
