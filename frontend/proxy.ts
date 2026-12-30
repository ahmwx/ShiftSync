import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

const PUBLIC_CACHEABLE_PATHS = new Set(['/', '/docs', '/terms', '/privacy'])

export async function proxy(request: NextRequest) {
    // Public static pages never require session checks or Set-Cookie headers,
    // ensuring CDN caching stays fast and strictly free of user session cookies.
    if (PUBLIC_CACHEABLE_PATHS.has(request.nextUrl.pathname)) {
        return NextResponse.next()
    }
    return await updateSession(request)
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|llms\\.txt|robots\\.txt|sitemap\\.xml|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
