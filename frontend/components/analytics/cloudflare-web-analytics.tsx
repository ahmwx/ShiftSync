import Script from "next/script";

const BEACON_TOKEN = process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN?.trim() ?? "";

/**
 * Env-gated, cookie-less Cloudflare Web Analytics loader.
 * Renders nothing (zero external scripts or beacons) until
 * NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN is configured.
 */
export function CloudflareWebAnalytics() {
  if (!BEACON_TOKEN) return null;

  return (
    <Script
      id="cf-web-analytics"
      strategy="afterInteractive"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token: BEACON_TOKEN })}
    />
  );
}
