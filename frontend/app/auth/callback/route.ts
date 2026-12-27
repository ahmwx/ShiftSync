import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

function sanitizeNextPath(raw: string | null): string {
    if (
        !raw ||
        !raw.startsWith("/") ||
        raw.startsWith("//") ||
        raw.includes("\\") ||
        raw.includes("://") ||
        /[\r\n\t\0]/.test(raw)
    ) {
        return "/dashboard";
    }
    try {
        const parsed = new URL(raw, "http://localhost");
        if (parsed.origin !== "http://localhost") {
            return "/dashboard";
        }
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return "/dashboard";
    }
}

function getHomeForRole(role: string | null | undefined): string {
    if (role === "faculty") return "/dashboard/faculty";
    if (role === "student") return "/dashboard/student";
    return "/dashboard";
}

export async function GET(req: NextRequest) {
    const requestUrl = new URL(req.url);
    const code = requestUrl.searchParams.get("code");
    const oauthError = requestUrl.searchParams.get("error");
    const nextPath = sanitizeNextPath(requestUrl.searchParams.get("next"));
    const origin = requestUrl.origin;

    if (oauthError) {
        const dest = new URL(nextPath, origin);
        dest.searchParams.set("oauth_error", oauthError);
        return NextResponse.redirect(dest);
    }

    if (!code) {
        return NextResponse.redirect(new URL("/login?error=missing_oauth_code", origin));
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.session?.user) {
        console.error("[auth/callback] Code exchange failed:", error?.message);
        const dest = new URL("/login", origin);
        dest.searchParams.set("error", "oauth_exchange_failed");
        return NextResponse.redirect(dest);
    }

    // Persist Google refresh token server-side in private schema when returned
    const refreshToken = data.session.provider_refresh_token;
    if (refreshToken) {
        try {
            const admin = createAdminClient();
            const { error: rpcErr } = await admin.rpc("upsert_google_oauth_token", {
                p_user_id: data.session.user.id,
                p_refresh_token: refreshToken,
                p_scope: "https://www.googleapis.com/auth/calendar.events",
            });
            if (rpcErr) {
                console.error("[auth/callback] Failed to store refresh token:", rpcErr.message);
            }
        } catch (err) {
            console.error("[auth/callback] Token persistence error:", err);
        }
    }

    // Enforce institution assignment: magic links and callbacks must never allow
    // uninvited users to enter the workspace or self-elevate to admin.
    const { data: profile } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", data.session.user.id)
        .maybeSingle();

    const isLoginRedirect = nextPath === "/login" || nextPath.startsWith("/login?");
    if (!isLoginRedirect && (!profile || !profile.institution_id)) {
        await supabase.auth.signOut().catch(() => {});
        return NextResponse.redirect(new URL("/login?error=no_institution", origin));
    }

    const resolvedNext = nextPath === "/dashboard" ? getHomeForRole(profile?.role) : nextPath;
    const dest = new URL(resolvedNext, origin);
    if (refreshToken && resolvedNext.startsWith("/dashboard/settings")) {
        dest.searchParams.set("calendar", "connected");
    }
    return NextResponse.redirect(dest);
}
