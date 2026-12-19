import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

// The only pages a guest may open; every other page needs a session. Info pages (terms, privacy, contact) must be readable before signing up.
const PUBLIC = new Set(['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau'])
const PUBLIC_PREFIX = '/thong-tin/'

// Optimistic gate: it only sees whether a session cookie exists. The (site) and (reader) layouts check the session itself,
// so a revoked or expired session still ends on the login page. Kept free of app imports, as the proxy docs advise;
// 'mock_role' is ROLE_COOKIE in src/server/session.ts and the MOCK test mirrors isMockMode().
export function proxy(req: NextRequest): NextResponse {
  const { pathname, search } = req.nextUrl
  if (PUBLIC.has(pathname) || pathname.startsWith(PUBLIC_PREFIX)) return NextResponse.next()
  const mock = process.env.MOCK === undefined || process.env.MOCK === '1'
  if (mock ? req.cookies.has('mock_role') : getSessionCookie(req) !== null) return NextResponse.next()
  const url = new URL('/dang-nhap', req.url)
  if (pathname !== '/') url.searchParams.set('next', pathname + search)
  return NextResponse.redirect(url)
}

// /api keeps its own auth (public reads stay public for the mobile app); files with an extension are static assets.
export const config = { matcher: ['/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)'] }
