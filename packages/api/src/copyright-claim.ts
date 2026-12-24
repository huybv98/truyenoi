import type { CopyrightClaimInput } from './types'
import { isWebUrl } from './author-application'

export function normalizeClaim(i: CopyrightClaimInput): { name: string; email: string; description: string; evidenceUrl: string | null } {
  return { name: i.name.trim(), email: i.email.trim(), description: i.description.trim(), evidenceUrl: i.evidenceUrl?.trim() || null }
}

/** The longest text each field takes. */
export const CLAIM_MAX = { name: 100, email: 200, description: 2000, evidenceUrl: 500 } as const

// A plain shape check: the admin writes to this address by hand, so it only has to look like one.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Shared by the form and the service, so both show the same message for each field.
export function claimErrors(input: CopyrightClaimInput): Record<string, string> {
  const { name, email, description, evidenceUrl } = normalizeClaim(input)
  const f: Record<string, string> = {}
  if (name.length < 2 || name.length > CLAIM_MAX.name) f.name = 'Họ tên dài 2–100 ký tự'
  if (email.length > CLAIM_MAX.email || !EMAIL.test(email)) f.email = 'Nhập email liên hệ hợp lệ'
  if (description.length < 10 || description.length > CLAIM_MAX.description) f.description = 'Mô tả dài 10–2000 ký tự'
  // Admins open it as a link, so only web URLs (never javascript:) are kept.
  if (evidenceUrl !== null && (evidenceUrl.length > CLAIM_MAX.evidenceUrl || !isWebUrl(evidenceUrl))) f.evidenceUrl = 'Nhập link http:// hoặc https://'
  if (input.confirm !== true) f.confirm = 'Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền'
  return f
}
