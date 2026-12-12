import { createHash, timingSafeEqual } from 'node:crypto'
import { serverEnv } from '@/server/env'
import { AppError, json, noContent, withRoute } from '@/server/http'
import { getRepo, isMockMode } from '@/server/repo'
import { checkUsageAlerts } from '@/server/services/alerts'

// Hashing first gives equal lengths, so the comparison leaks neither the secret nor its length through timing.
const digest = (s: string) => createHash('sha256').update(s).digest()
// Windows last at most an hour (reports), so one that started 25 hours ago ended over a day ago.
const RATE_LIMIT_RETENTION_MS = 25 * 3600_000

// Vercel Cron calls this daily with "Authorization: Bearer <CRON_SECRET>" (vercel.json).
export const GET = withRoute(async (req: Request) => {
  // Mock mode has no file store: nothing to clean, and no backend env to read.
  if (isMockMode()) return noContent()
  if (!timingSafeEqual(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${serverEnv().cronSecret}`))) {
    throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  }
  const repo = getRepo()
  const now = new Date().toISOString()
  // Rows first, re-checked inside the delete: a key attached since it was listed keeps its row and its file.
  // If storage fails afterwards, the cost is a leaked object, never a referenced file lost.
  const keys = await repo.deleteUploads(await repo.listCleanup(now), now)
  const { deleteObjects } = await import('@/server/storage')
  await deleteObjects(keys)
  // The free-tier DB blocks writes at 90%, so finished rate-limit windows must not pile up.
  await repo.deleteRateLimits(new Date(Date.parse(now) - RATE_LIMIT_RETENTION_MS).toISOString())
  // Last, so a failure here never strands rows already deleted above with their objects still stored.
  await checkUsageAlerts(now)
  return json({ deleted: keys.length })
})
