import { apiFetch } from '@/lib/api/client'
import { presignResponseSchema } from '@/lib/api/schemas'
import type { UploadKind } from '@/lib/api/types'
import { validateUpload } from '@/lib/upload'

// shortcut: no WebP/MP3 conversion in the browser; the picked file is treated as already converted (original size).
// Real compression arrives with the backend phase; until then limits are checked on the original bytes.
export const ASSUMED_TYPE: Record<UploadKind, string> = { cover: 'image/webp', page: 'image/webp', audio: 'audio/mpeg' }

// Validates, presigns, then PUTs to the (mock) upload URL. Returns the storage key; throws Error with a Vietnamese message.
export async function uploadFile(kind: UploadKind, file: File, remainingBytes: number, storyId?: string): Promise<string> {
  const check = validateUpload(kind, ASSUMED_TYPE[kind], file.size, remainingBytes)
  if (!check.ok) throw new Error(check.message)
  const p = await apiFetch('/api/v1/uploads/presign', presignResponseSchema, { method: 'POST', body: JSON.stringify({ kind, contentType: ASSUMED_TYPE[kind], sizeBytes: file.size, storyId }) })
  let res: Response
  try { res = await fetch(p.uploadUrl, { method: 'PUT', body: file }) } catch { throw new Error('Không kết nối được máy chủ') }
  if (!res.ok) throw new Error('Tải tệp lên không thành công')
  return p.key
}

export const errText = (e: unknown): string => (e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại')
