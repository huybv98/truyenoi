import type { Quota, StorageUsage } from '@truyenoi/api/types'
import { atBlockLevel, blockedKinds, DEFAULT_AUDIO_LIMIT, DEFAULT_IMAGE_LIMIT, r2UsedBytes } from '@/lib/admin'
import { workerRequestsToday } from '@/server/cloudflare'
import { getRepo, isMockMode } from '@/server/repo'

// Free-plan limits (spec 6.6).
const R2_LIMIT = 10 * 1024 ** 3
const DB_LIMIT = 0.5 * 1024 ** 3
const WORKER_LIMIT = 100_000
// Mock mode has no Worker and no backend env to read, so the panel shows a fixed figure.
const MOCK_WORKER_REQUESTS = 12_345

// Used bytes are the author's uploads that are not orphaned (pending included); limits are per user, else the defaults.
export async function authorQuotas(userId: string): Promise<{ image: Quota; audio: Quota }> {
  const repo = getRepo()
  const { image, audio } = await repo.storageUsed(userId)
  const user = await repo.findUser(userId)
  return {
    image: { usedBytes: image, limitBytes: user?.imageQuotaBytes ?? DEFAULT_IMAGE_LIMIT },
    audio: { usedBytes: audio, limitBytes: user?.audioQuotaBytes ?? DEFAULT_AUDIO_LIMIT },
  }
}

// Mock mode has no bucket; storage is imported on demand so it never loads the S3 SDK.
const backupBytes = async () => (isMockMode() ? 0 : (await import('@/server/storage')).backupBytes())

export async function storageUsage(): Promise<StorageUsage> {
  const repo = getRepo()
  // Sequential: inside a transaction (the DB tests) one client must not run two queries at once.
  const { image, audio } = await repo.storageUsed()
  const dbBytes = await repo.dbSizeBytes()
  const workerUsed = isMockMode() ? MOCK_WORKER_REQUESTS : await workerRequestsToday()
  const r2 = { imageBytes: image, audioBytes: audio, backupBytes: await backupBytes(), limitBytes: R2_LIMIT }
  return {
    r2,
    db: { usedBytes: dbBytes, limitBytes: DB_LIMIT },
    workerRequestsToday: { used: workerUsed, limit: WORKER_LIMIT },
    blocked: blockedKinds(r2UsedBytes(r2), R2_LIMIT, workerUsed, WORKER_LIMIT),
  }
}

// Chapter text lives in the database, so a nearly full database stops chapter content writes.
export const isDbBlocked = async (): Promise<boolean> => atBlockLevel(await getRepo().dbSizeBytes(), DB_LIMIT)
