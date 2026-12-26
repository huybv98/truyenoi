import { createHash, timingSafeEqual } from 'node:crypto'
import { vnDay } from '@/lib/vn-day'
import { serverEnv } from '@/server/env'
import { RECEIPTS_KEPT_MS } from '@/server/expo-push'
import { AppError, json, noContent, withRoute } from '@/server/http'
import { getRepo, isMockMode } from '@/server/repo'
import { checkUsageAlerts } from '@/server/services/alerts'
import { sendDigests } from '@/server/services/digest'
import { deliverPushes } from '@/server/services/push'

// Hashing first gives equal lengths, so the comparison leaks neither the secret nor its length through timing.
const digest = (s: string) => createHash('sha256').update(s).digest()
// Windows last at most an hour (reports), so one that started 25 hours ago ended over a day ago.
const RATE_LIMIT_RETENTION_MS = 25 * 3600_000
// Each publish writes one row per follower; old notices go so the free-tier DB does not fill up with them.
const NOTIFICATION_RETENTION_MS = 90 * 86_400_000
// Better Auth deletes an expired session only when its cookie comes back. A phone signed out without a network never sends it, so its
// person's notices would go there for ever, and every old session would keep an IP address. Not at once: people who have been away
// for a while are the ones notices should bring back.
const SESSION_RETENTION_MS = 30 * 86_400_000
// Rankings look back at most 30 days; a few spare days keep the window whole if the cron skips a run.
const DAILY_VIEWS_RETENTION_DAYS = 35
// listCleanup returns at most this many keys (Repo); a full batch means more may be waiting.
const CLEANUP_BATCH = 1000
// Leaves room in the function's time limit for the steps after the file cleanup.
const CLEANUP_BUDGET_MS = 20_000
// No digest email starts after this; with its 10 s send limit the run still ends inside maxDuration.
const DIGEST_DEADLINE_MS = 45_000
// The budget above needs more than the platform default (10 s on older Vercel projects); 60 s is allowed on every Vercel plan.
export const maxDuration = 60

// Vercel Cron calls this daily with "Authorization: Bearer <CRON_SECRET>" (vercel.json).
export const GET = withRoute(async (req: Request) => {
  // Mock mode has no file store: nothing to clean, and no backend env to read.
  if (isMockMode()) return noContent()
  if (!timingSafeEqual(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${serverEnv().cronSecret}`))) {
    throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  }
  const repo = getRepo()
  const now = new Date().toISOString()
  const { deleteObjects } = await import('@/server/storage')
  const started = Date.now()
  let deleted = 0
  // Batches until the backlog is gone (a deleted comic can leave thousands of files) or the time budget runs out.
  for (;;) {
    const listed = await repo.listCleanup(now)
    // Rows first, re-checked inside the delete: a key attached since it was listed keeps its row and its file.
    const rows = await repo.deleteUploads(listed, now)
    const failed = new Set(await deleteObjects(rows.map((r) => r.key)))
    deleted += rows.length - failed.size
    // Files the store kept go back as orphaned rows, unreferenced by construction, so the next run retries them;
    // stop now, as they would be listed again at once and a failing store is better left alone until tomorrow.
    if (failed.size) {
      await repo.insertOrphans(rows.filter((r) => failed.has(r.key)))
      break
    }
    if (listed.length < CLEANUP_BATCH || Date.now() - started >= CLEANUP_BUDGET_MS) break
  }
  // Safety net for scheduled chapters on days when no public read triggers them.
  await repo.publishDueChapters(now)
  // The free-tier DB blocks writes at 90%, so finished rate-limit windows must not pile up.
  await repo.deleteRateLimits(new Date(Date.parse(now) - RATE_LIMIT_RETENTION_MS).toISOString())
  await repo.deleteNotifications(new Date(Date.parse(now) - NOTIFICATION_RETENTION_MS).toISOString())
  await repo.deleteSessions(new Date(Date.parse(now) - SESSION_RETENTION_MS).toISOString())
  // Also here, for a server whose key for the app was taken away: a ticket holds a phone's address.
  await repo.deleteTickets(new Date(Date.parse(now) - RECEIPTS_KEPT_MS).toISOString())
  await repo.deleteDailyViews(vnDay(new Date(now), DAILY_VIEWS_RETENTION_DAYS))
  // Last, so a failure here never strands rows already deleted above with their objects still stored.
  await checkUsageAlerts(now)
  // The cleanup above is done and committed; a delivery problem must not report it as failed.
  await deliverPushes().catch((e: unknown) => { console.error('deliverPushes failed', e) })
  await sendDigests(now, started + DIGEST_DEADLINE_MS).catch((e: unknown) => { console.error('sendDigests failed', e) })
  return json({ deleted })
})
