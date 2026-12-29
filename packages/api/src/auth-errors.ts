export const BANNED_MESSAGE = 'Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.'

const TEXT: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email hoặc mật khẩu không đúng.',
  USER_ALREADY_EXISTS: 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".',
  PASSWORD_TOO_SHORT: 'Mật khẩu cần ít nhất 8 ký tự.',
  PASSWORD_TOO_LONG: 'Mật khẩu tối đa 128 ký tự.',
  INVALID_EMAIL: 'Email không hợp lệ.',
  INVALID_TOKEN: 'Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.',
  ACCOUNT_BANNED: BANNED_MESSAGE, // ours, not Better Auth's
}

// Better Auth error codes (1.7) as Vietnamese text. Its own messages are English, so they are never shown.
// VALIDATION_ERROR carries the field only in its message; the browser's type="email" accepts a@b.c, Better Auth does not.
export function authErrorText(e: { status: number; code?: string; message?: string }): string {
  if (e.status === 429) return 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'
  if (e.code === 'VALIDATION_ERROR' && e.message?.includes('[body.email]')) return TEXT.INVALID_EMAIL!
  return (e.code && TEXT[e.code]) || 'Có lỗi xảy ra, vui lòng thử lại'
}
