import type { Me, Quota, UploadKind } from '@/lib/api/types'
import { DEFAULT_AUDIO_LIMIT, DEFAULT_IMAGE_LIMIT } from '@/lib/admin'
import { CONTENT_TYPES, type UploadCheck, validateUpload } from '@/lib/upload'
import { webpSize } from '@/lib/webp'
import { AppError } from '@/server/http'
import { MOCK_FILE_BYTES } from '@/server/mock/usage'
import { getRepo, isMockMode, type StoryRow } from '@/server/repo'
import { invalid, nowIso } from './shared'

export interface VerifiedFile { sizeBytes: number; width?: number; height?: number }

const NOT_UPLOADED = 'Tệp chưa được tải lên hoặc không hợp lệ'
// Enough for every WebP header form (VP8, VP8L, VP8X) that webpSize reads.
const WEBP_HEADER_BYTES = 30

export async function quotas(userId: string, limits: { imageQuotaBytes: number | null; audioQuotaBytes: number | null }): Promise<{ image: Quota; audio: Quota }> {
  const { image, audio } = await getRepo().storageUsed(userId)
  return { image: { usedBytes: image, limitBytes: limits.imageQuotaBytes ?? DEFAULT_IMAGE_LIMIT }, audio: { usedBytes: audio, limitBytes: limits.audioQuotaBytes ?? DEFAULT_AUDIO_LIMIT } }
}

// Bytes the payer may still use of this kind; storageUsed already counts pending uploads at their declared size.
async function quotaLeft(payerId: string, kind: UploadKind): Promise<number> {
  const user = await getRepo().findUser(payerId)
  const q = (await quotas(payerId, user ?? { imageQuotaBytes: null, audioQuotaBytes: null }))[kind === 'audio' ? 'audio' : 'image']
  return q.limitBytes - q.usedBytes
}

// The story owner pays, also when an admin uploads for them; a new story or one without an owner bills the uploader.
export const payerFor = (story: StoryRow | null, viewer: Me): string => story?.ownerId ?? viewer.id

// Oversize files share the 413 code with quota overrun (API spec section 2); only a wrong type is a validation error.
export function assertUpload(check: UploadCheck): void {
  if (!check.ok) throw check.reason === 'type' ? new AppError('VALIDATION_ERROR', 400, check.message) : new AppError('QUOTA_EXCEEDED', 413, check.message)
}

// Backend presign: a pending row billed to the payer. Its declared size counts against the payer's quota until it is attached or cleaned.
export async function presignUpload(viewer: Me, story: StoryRow | null, key: string, input: { kind: UploadKind; contentType: string; sizeBytes: number }, expiresInSec: number): Promise<string> {
  const repo = getRepo()
  const payer = payerFor(story, viewer)
  assertUpload(validateUpload(input.kind, input.contentType, input.sizeBytes, await quotaLeft(payer, input.kind)))
  await repo.insertUpload({ key, ownerId: payer, kind: input.kind, sizeBytes: input.sizeBytes, createdAt: nowIso() })
  const { presignPut } = await import('@/server/storage')
  return presignPut(key, input.contentType, input.sizeBytes, expiresInSec)
}

// Checks keys new to a story or chapter before the repo attaches them, and measures them. Kept keys are never re-checked.
export async function verifyNewKeys(kind: UploadKind, keys: string[], payerId: string, field: string): Promise<Map<string, VerifiedFile>> {
  const unique = [...new Set(keys)]
  // shortcut: mock mode has no file store, so nothing is checked and every file gets the mock page size and size estimate.
  if (isMockMode()) return new Map(unique.map((k) => [k, { sizeBytes: MOCK_FILE_BYTES[kind], width: 360, height: 480 }]))
  const out = new Map<string, VerifiedFile>()
  if (!unique.length) return out
  const repo = getRepo()
  // Imported on demand so mock mode never loads the S3 SDK.
  const { headObject, readRange } = await import('@/server/storage')
  const rows = new Map((await repo.findUploads(unique)).map((u) => [u.key, u]))
  // Unknown, another kind, already attached or orphaned, billed to someone else: none of these reach storage.
  const files = await Promise.all(unique.map(async (key) => {
    const row = rows.get(key)
    if (row?.kind !== kind || row.status !== 'pending' || row.ownerId !== payerId) return { key, declared: 0, head: null, header: null }
    const head = await headObject(key)
    // A range read of an empty object is a 416 error; the empty file is rejected below as not uploaded.
    const header = kind !== 'audio' && head?.sizeBytes ? await readRange(key, 0, WEBP_HEADER_BYTES - 1) : null
    return { key, declared: row.sizeBytes, head, header }
  }))
  // These pending rows are already in storageUsed at their declared size; the measured size replaces it, it does not add to it.
  let left = (await quotaLeft(payerId, kind)) + files.reduce((n, f) => n + f.declared, 0)
  for (const { key, head, header } of files) {
    // An empty object counts as not uploaded: presign never allows size 0.
    if (!head?.sizeBytes) throw invalid({ [field]: NOT_UPLOADED })
    // The same size and quota rules as presign, now on the measured size.
    const check = validateUpload(kind, CONTENT_TYPES[kind], head.sizeBytes, left)
    if (!check.ok) {
      // The file can never be attached now, so cleanup may delete it right away.
      await repo.markUploads([key], 'orphaned')
      assertUpload(check)
    }
    left -= head.sizeBytes
    const size = kind === 'audio' ? {} : header && webpSize(header)
    if (!size) throw invalid({ [field]: 'Ảnh phải là WebP' })
    out.set(key, { sizeBytes: head.sizeBytes, ...size })
  }
  for (const [key, f] of out) await repo.confirmUploadSize(key, f.sizeBytes)
  return out
}
