"use client";

import { useCallback, useEffect, useRef } from "react";
import Script from "next/script";
import { useTheme } from "@/components/theme-provider";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const isTurnstileClientEnabled = SITE_KEY.length > 0;

type TurnstileWidgetId = string;

interface TurnstileRenderOptions {
  sitekey: string;
  action: string;
  theme?: "light" | "dark" | "auto";
  callback: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  readonly action: string;
  readonly onToken: (token: string) => void;
  readonly resetKey?: number;
}

/**
 * Env-gated explicit Turnstile widget.
 * Renders nothing (and loads zero external scripts) when NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset.
 */
export function TurnstileWidget({ action, onToken, resetKey = 0 }: TurnstileWidgetProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const onTokenRef = useRef(onToken);
  const lastResetKeyRef = useRef(resetKey);
  const lastThemeRef = useRef<"light" | "dark">(resolvedTheme === "dark" ? "dark" : "light");

  const widgetTheme: "light" | "dark" = resolvedTheme === "dark" ? "dark" : "light";

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const renderWidget = useCallback(() => {
    if (!SITE_KEY || !containerRef.current || !window.turnstile) return;
    if (widgetIdRef.current !== null) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: SITE_KEY,
      action,
      theme: widgetTheme,
      callback: (token: string) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(""),
      "error-callback": () => onTokenRef.current(""),
    });
    lastThemeRef.current = widgetTheme;
  }, [action, widgetTheme]);

  // Render immediately if the script was already loaded by an earlier route/tab.
  useEffect(() => {
    if (!SITE_KEY) return;
    renderWidget();
  }, [renderWidget]);

  // Re-render when switching light/dark mode so the widget surface matches the active theme.
  useEffect(() => {
    if (!SITE_KEY || !window.turnstile || widgetIdRef.current === null) return;
    if (lastThemeRef.current === widgetTheme) return;

    window.turnstile.remove?.(widgetIdRef.current);
    widgetIdRef.current = null;
    onTokenRef.current("");
    renderWidget();
  }, [renderWidget, widgetTheme]);

  // Reset single-use token whenever the parent increments resetKey after a submission attempt.
  useEffect(() => {
    if (!SITE_KEY || lastResetKeyRef.current === resetKey) return;
    lastResetKeyRef.current = resetKey;
    onTokenRef.current("");
    if (widgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  // Clean up widget instance on unmount.
  useEffect(() => {
    return () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove?.(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, []);

  if (!SITE_KEY) return null;

  return (
    <div className="flex justify-center pt-1">
      <Script
        src={TURNSTILE_SCRIPT_SRC}
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} />
    </div>
  );
}
