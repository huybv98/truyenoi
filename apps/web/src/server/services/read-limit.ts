import { AppError } from '@truyenoi/api/errors'
import { READ_TOO_FAST } from '@truyenoi/api/reader'
import { getRepo, isMockMode } from '@/server/repo'
import { rateLimit } from '@/server/rate-limit'

const SEEN_WINDOW_SEC = 600

// Anti-scraping (spec 2026-12-19 D1): chapter content (reader, listen page, chapter and audio API) per reader, 60 a minute
// and 600 an hour. `who` is the user id, or `ip:<address>` for a guest. A chapter already served to the same reader in the
// current 10-minute window is free: the next-chapter prefetch then the visit, a reload, reading then listening.
// shortcut: fixed windows, so a re-read just after a 10-minute boundary counts again, and two loads of one chapter racing
// may both count; both only make the limit slightly stricter.
export async function gateChapterRead(who: string, slug: string, n: number, now = new Date()): Promise<void> {
  if (isMockMode()) return
  const repo = getRepo()
  const seen = `read-seen:${who}:${slug}:${n}`
  if ((await repo.hitRateLimit(seen, SEEN_WINDOW_SEC, now.toISOString(), 0)) > 0) return
  await rateLimit(`read-min:${who}`, 60, 60, READ_TOO_FAST, now)
  await rateLimit(`read-hour:${who}`, 600, 3600, READ_TOO_FAST, now)
  // Marked only once allowed, so retrying a refused chapter is refused again.
  await repo.hitRateLimit(seen, SEEN_WINDOW_SEC, now.toISOString())
}

// Pages show a friendly screen rather than an error page: true when this read is over the limit.
export async function readTooFast(who: string, slug: string, n: number): Promise<boolean> {
  try {
    await gateChapterRead(who, slug, n)
    return false
  } catch (e) {
    if (e instanceof AppError && e.status === 429) return true
    throw e
  }
}
