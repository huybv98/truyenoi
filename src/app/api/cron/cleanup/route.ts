import { createHash, timingSafeEqual } from 'node:crypto'
import { serverEnv } from '@/server/env'
import { AppError, json, noContent, withRoute } from '@/server/http'
import { getRepo, isMockMode } from '@/server/repo'

// Hashing first gives equal lengths, so the comparison leaks neither the secret nor its length through timing.
const digest = (s: string) => createHash('sha256').update(s).digest()

// Vercel Cron calls this daily with "Authorization: Bearer <CRON_SECRET>" (vercel.json).
export const GET = withRoute(async (req: Request) => {
  // Mock mode has no file store: nothing to clean, and no backend env to read.
  if (isMockMode()) return noContent()
  if (!timingSafeEqual(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${serverEnv().cronSecret}`))) {
    throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  }
  const repo = getRepo()
  const keys = await repo.listCleanup(new Date().toISOString())
  const { deleteObjects } = await import('@/server/storage')
  // Files first: if storage fails the rows stay, and the next run retries them.
  await deleteObjects(keys)
  await repo.deleteUploads(keys)
  return json({ deleted: keys.length })
})
