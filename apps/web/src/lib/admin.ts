import type { StorageUsage, UploadKind } from '@truyenoi/api/types'

const GB = 1024 ** 3

// Quota when the admin has not set one; shared by the quota service and the admin UI wording.
export const DEFAULT_IMAGE_LIMIT = 2 * GB
export const DEFAULT_AUDIO_LIMIT = GB

// Warn from 90%; a zero limit with any usage is already over.
export function usageLevel(used: number, limit: number): 'ok' | 'warn' {
  return used > 0 && used >= limit * 0.9 ? 'warn' : 'ok'
}

export const MAX_QUOTA_GB = 1024

// Empty input means "use the default" (null); plain decimals only (comma or dot), so "0x10" and "1e3" are rejected.
export function gbInputToBytes(raw: string): number | null | 'invalid' {
  const s = raw.trim()
  if (s === '') return null
  if (!/^\d+([.,]\d+)?$/.test(s)) return 'invalid'
  const n = Number(s.replace(',', '.'))
  return n <= MAX_QUOTA_GB ? Math.round(n * GB) : 'invalid'
}

export function bytesToGbInput(bytes: number | null): string {
  return bytes === null ? '' : String(Math.round((bytes / GB) * 100) / 100)
}

// Binary GB everywhere (matches the 2 GB / 1 GB defaults), so every screen shows the same unit.
export function formatGb(bytes: number): string {
  return `${(bytes / GB).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} GB`
}

// undefined = admin left the field alone, so the original bytes are kept (no silent rounding through the 2-decimal text).
export function quotaChange(initialText: string, text: string): number | null | 'invalid' | undefined {
  return text === initialText ? undefined : gbInputToBytes(text)
}

// Free-plan limits are hard caps, so writes stop at 90% while there is still room left.
export const atBlockLevel = (used: number, limit: number): boolean => used >= 0.9 * limit

// Everything on R2: user files and the DB backups (spec 6.10: backups count toward the R2 total, not an author's quota).
export const r2UsedBytes = (r2: Omit<StorageUsage['r2'], 'limitBytes'>): number => r2.imageBytes + r2.audioBytes + r2.backupBytes

// At 90% of the plan limit on R2 or Worker requests: block every upload kind.
export function blockedKinds(r2UsedBytes: number, r2Limit: number, workerUsed: number, workerLimit: number): UploadKind[] {
  return atBlockLevel(r2UsedBytes, r2Limit) || atBlockLevel(workerUsed, workerLimit) ? ['cover', 'page', 'audio', 'banner', 'avatar'] : []
}

// Both confirm dialogs that ban a person (users table, report queue) say what it does in these words.
export const BAN_DESCRIPTION = 'Người này bị đăng xuất khỏi mọi máy và không đăng nhập lại được bằng bất kỳ cách nào, cho tới khi quản trị viên mở khóa ở bảng Người dùng. Bình luận, đánh giá và truyện của họ vẫn còn. Chương đã hẹn giờ không tự đăng trong lúc bị khóa, mở khóa rồi mới đăng. Các báo cáo về người này được đóng.'
