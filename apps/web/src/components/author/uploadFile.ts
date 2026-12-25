import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { presignResponseSchema } from '@truyenoi/api/schemas'
import type { UploadKind } from '@truyenoi/api/types'
import { CONTENT_TYPES } from '@truyenoi/api/upload'
import { validateUpload } from '@/lib/upload'

// The presign limit is a fixed 60-second window, so four 15-second waits always reach a fresh one.
const RETRY_MS = 15_000
const RETRIES = 4

async function presign(body: string, onWait?: () => void) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await apiFetch('/api/v1/uploads/presign', presignResponseSchema, { method: 'POST', body })
    } catch (e) {
      if (!(e instanceof ApiClientError && e.status === 429) || attempt === RETRIES) throw e
      onWait?.()
      await new Promise((r) => setTimeout(r, RETRY_MS))
    }
  }
}

// Validates, presigns, then PUTs the already-compressed file to the upload URL. Returns the storage key; throws Error with a Vietnamese message.
// onWait fires when the server rate-limits presigning and the upload is about to wait before retrying (a comic chapter presigns once per page).
export async function uploadFile(kind: UploadKind, file: Blob, remainingBytes: number, storyId?: string, onWait?: () => void): Promise<string> {
  const contentType = CONTENT_TYPES[kind]
  const check = validateUpload(kind, contentType, file.size, remainingBytes)
  if (!check.ok) throw new Error(check.message)
  const p = await presign(JSON.stringify({ kind, contentType, sizeBytes: file.size, storyId }), onWait)
  let res: Response
  // The presigned signature covers Content-Type, so the PUT must send the type it was signed for.
  try { res = await fetch(p.uploadUrl, { method: 'PUT', body: file, headers: { 'content-type': contentType } }) } catch { throw new Error('Không kết nối được máy chủ') }
  if (!res.ok) throw new Error('Tải tệp lên không thành công')
  return p.key
}

export const errText = (e: unknown): string => (e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại')
