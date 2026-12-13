import type { AuthorApplicationInput } from '@/lib/api/types'

// A rejected applicant may apply again this many days after the decision.
export const REAPPLY_DAYS = 7
export const reapplyAt = (decidedAt: string) => new Date(Date.parse(decidedAt) + REAPPLY_DAYS * 86_400_000).toISOString()
// "17:00 20/12/2026" in Vietnam time, for the 409 message and the form, so both name the same moment.
export const vnDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

export function normalizeApplication(i: AuthorApplicationInput): { penName: string; intro: string; sampleUrl: string | null } {
  return { penName: i.penName.trim(), intro: i.intro.trim(), sampleUrl: i.sampleUrl?.trim() || null }
}

export const isWebUrl = (s: string) => {
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

// Shared by the form and the service, so both show the same message for each field.
export function applicationErrors(input: AuthorApplicationInput): Record<string, string> {
  const { penName, intro, sampleUrl } = normalizeApplication(input)
  const f: Record<string, string> = {}
  if (penName.length < 2 || penName.length > 50) f.penName = 'Bút danh dài 2–50 ký tự'
  if (intro.length < 10 || intro.length > 1000) f.intro = 'Giới thiệu dài 10–1000 ký tự'
  // The link is shown to admins as a clickable link, so only web URLs (never javascript:) are kept.
  if (sampleUrl !== null && (sampleUrl.length > 500 || !isWebUrl(sampleUrl))) f.sampleUrl = 'Nhập link http:// hoặc https://'
  return f
}
