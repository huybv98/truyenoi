import { NAME_MAX, nameError } from '@truyenoi/api/account'
import { BANNED_MESSAGE } from '@truyenoi/api/auth-errors'

export const LINK_BLOCKED_MESSAGE = 'Email này đã đăng ký bằng mật khẩu nhưng chưa xác nhận. Hãy dùng "Quên mật khẩu" để lấy lại tài khoản rồi thử lại.'

export const ADMIN_KEPT_MESSAGE = 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.'

export const ADMIN_NOT_BANNED_MESSAGE = 'Hãy hạ vai trò quản trị viên trước khi khóa'

// Sign-up does not prove email ownership yet, so a squatter could pre-register someone's email and keep access
// after the real owner links Google or Apple. Linking into an existing user therefore needs a verified email (a reset link counts).
export function canLinkAccount(user: { emailVerified: boolean } | null, providerId: string): boolean {
  return user === null || providerId === 'credential' || user.emailVerified
}

// Control, format and lone surrogate characters: Postgres refuses NUL, and the others hide or reorder text. A ZWJ stays only
// after an emoji, which it joins to the next one.
const UNSEEN = /(?<!\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]?)\u200D|(?!\u200D)[\p{Cc}\p{Cf}\p{Cs}]/gu

// A display name out of what Google, the app (for Apple) or a sign-up by email sent, within the rule of the profile form.
// Cut between whole characters as a reader sees them, so no emoji or accent is split.
export function providerName(raw: string | undefined): string {
  let name = ''
  for (const { segment } of new Intl.Segmenter('vi').segment((raw ?? '').normalize('NFC').replace(UNSEEN, '').trim())) {
    if (name.length + segment.length > NAME_MAX) break
    name += segment
  }
  name = name.trim()
  return nameError(name) === null ? name : 'Bạn đọc'
}

// Codes Better Auth appends as ?error= when Google sign-in fails: its own implicit-link refusal, and the codes of our hooks.
export function oauthErrorText(code: string): string {
  if (code === 'ACCOUNT_BANNED') return BANNED_MESSAGE
  return code === 'account_not_linked' || code === 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL' ? LINK_BLOCKED_MESSAGE : 'Đăng nhập Google không thành công, vui lòng thử lại.'
}
