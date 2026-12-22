import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

// The only pages a guest may open; every other page needs a session. Info pages (terms, privacy, contact) must be readable before signing up;
// the unsubscribe link in an email must work signed out.
const PUBLIC = new Set(['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau', '/huy-email'])
const PUBLIC_PREFIX = '/thong-tin/'

// Optimistic gate: it only sees whether a session cookie exists. The (site) and (reader) layouts check the session itself,
// so a revoked or expired session still ends on the login page. Kept free of app imports, as the proxy docs advise;
// 'mock_role' is ROLE_COOKIE in src/server/session.ts and the MOCK test mirrors isMockMode().
export function proxy(req: NextRequest): NextResponse {
  const { pathname, search } = req.nextUrl
  if (PUBLIC.has(pathname) || pathname.startsWith(PUBLIC_PREFIX)) return withCsp(NextResponse.next())
  const mock = process.env.MOCK === undefined || process.env.MOCK === '1'
  if (mock ? req.cookies.has('mock_role') : getSessionCookie(req) !== null) return withCsp(NextResponse.next())
  const url = new URL('/dang-nhap', req.url)
  if (pathname !== '/') url.searchParams.set('next', pathname + search)
  return NextResponse.redirect(url)
}

const origin = (url: string | undefined): string | null => {
  try {
    return url ? new URL(url).origin : null
  } catch {
    return null
  }
}
const list = (...parts: (string | null)[]) => parts.filter(Boolean).join(' ')

// Built per request from runtime env, so the media and upload hosts never drift from a value baked in at build time.
// 'unsafe-inline' scripts stay: a nonce would force every page to render dynamically (Next CSP guide); the policy still
// blocks foreign scripts, framing, plugins and <base> hijacks. Images allow any https host for Google profile pictures.
function csp(): string {
  const env = process.env
  const media = origin(env.MEDIA_BASE_URL)
  return [
    "default-src 'self'",
    list("script-src 'self' 'unsafe-inline'", env.NODE_ENV === 'development' ? "'unsafe-eval'" : null, 'https://static.cloudflareinsights.com'),
    "style-src 'self' 'unsafe-inline'",
    list("img-src 'self' data: blob: https:", media),
    list("media-src 'self' blob:", media),
    "font-src 'self'",
    // Uploads PUT straight to the presigned S3/R2 URL (path style, so the endpoint origin); the beacon and Sentry post out.
    list("connect-src 'self' blob:", origin(env.S3_ENDPOINT), origin(env.NEXT_PUBLIC_SENTRY_DSN), 'https://cloudflareinsights.com'),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

function withCsp(res: NextResponse): NextResponse {
  res.headers.set('content-security-policy', csp())
  return res
}

// /api keeps its own auth (public reads stay public for the mobile app); files with an extension are static assets.
export const config = { matcher: ['/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)'] }
