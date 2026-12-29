import { getSessionCookie } from 'better-auth/cookies'
import { AppError } from '@truyenoi/api/errors'
import { getRepo, isMockMode } from '@/server/repo'

const TOO_FAST = 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút'
const GUEST_API_LIMIT = 120
const GUEST_API_WINDOW_SEC = 60

// Per-user fixed windows in the rate_limits table: serverless instances share no memory.
export async function rateLimit(key: string, limit: number, windowSec: number, message = TOO_FAST, now = new Date()): Promise<void> {
  // Mock mode (e2e, the mock deploy) has no database and is never throttled.
  if (isMockMode()) return
  if ((await getRepo().hitRateLimit(key, windowSec, now.toISOString())) > limit) {
    throw new AppError('RATE_LIMITED', 429, message)
  }
}

// One budget covers a comment, a review, a story and a person; chapter errors have their own (services/chapter-reports).
export const limitReports = (userId: string): Promise<void> => rateLimit(`report:${userId}`, 10, 3600)

// Vercel sets x-forwarded-for itself (a client value is not passed through as the first entry); x-real-ip covers other proxies.
export function clientIp(h: Headers): string {
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip')?.trim() || 'unknown'
}

// Guests reading the public API (the mobile app before login, scripts): 120 GETs a minute per IP.
// shortcut: a forged session cookie skips this check (checking the session itself would cost a lookup on every GET); chapter
// content stays limited per IP through gateChapterRead. Upgrade by validating the session here if forged cookies show up.
export async function limitGuestApi(req: Request, now = new Date()): Promise<void> {
  if (req.method !== 'GET' || !new URL(req.url).pathname.startsWith('/api/v1/') || getSessionCookie(req) !== null) return
  await rateLimit(`api-ip:${clientIp(req.headers)}`, GUEST_API_LIMIT, GUEST_API_WINDOW_SEC, undefined, now)
}
