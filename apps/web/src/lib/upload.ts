import type { UploadKind } from '@truyenoi/api/types'

export const LIMITS = { cover: 2 * 1024 ** 2, page: 1024 ** 2, audio: 30 * 1024 ** 2, banner: 1024 ** 2, avatar: 100 * 1024 }
export const CONTENT_TYPES: Record<UploadKind, string> = { cover: 'image/webp', page: 'image/webp', audio: 'audio/mpeg', banner: 'image/webp', avatar: 'image/webp' }
// Profile pictures: exactly this many pixels square.
export const AVATAR_SIZE = 256
// Home carousel banners: width / height, and how far a measured file may be off it.
export const BANNER_RATIO = 3
export const BANNER_RATIO_SLACK = 0.02

// A key the server cannot use: unknown, someone else's, already attached, empty, or deleted by cleanup meanwhile.
export const NOT_UPLOADED = 'Tệp chưa được tải lên hoặc không hợp lệ'

const sizeText = (b: number) => (b >= 1024 ** 2 ? `${b / 1024 ** 2}MB` : `${b / 1024}KB`)

export type UploadCheck = { ok: true } | { ok: false; code: 'VALIDATION_ERROR' | 'QUOTA_EXCEEDED'; reason: 'type' | 'size' | 'quota'; message: string }

// Shared by the UI (early feedback) and the presign route (authoritative check).
export function validateUpload(kind: UploadKind, contentType: string, sizeBytes: number, remainingQuotaBytes: number): UploadCheck {
  if (contentType !== CONTENT_TYPES[kind]) return { ok: false, code: 'VALIDATION_ERROR', reason: 'type', message: kind === 'audio' ? 'Audio phải là MP3' : 'Ảnh phải là WebP' }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return { ok: false, code: 'VALIDATION_ERROR', reason: 'size', message: 'Tệp rỗng hoặc không hợp lệ' }
  if (sizeBytes > LIMITS[kind]) return { ok: false, code: 'VALIDATION_ERROR', reason: 'size', message: `Tệp tối đa ${sizeText(LIMITS[kind])}` }
  if (sizeBytes > remainingQuotaBytes) return { ok: false, code: 'QUOTA_EXCEEDED', reason: 'quota', message: kind === 'audio' ? 'Vượt hạn mức dung lượng audio' : 'Vượt hạn mức dung lượng ảnh' }
  return { ok: true }
}
