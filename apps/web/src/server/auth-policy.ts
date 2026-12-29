export const LINK_BLOCKED_MESSAGE = 'Email này đã đăng ký bằng mật khẩu nhưng chưa xác nhận. Hãy dùng "Quên mật khẩu" để lấy lại tài khoản rồi thử lại.'

export const ADMIN_KEPT_MESSAGE = 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.'

// Sign-up does not prove email ownership yet, so a squatter could pre-register someone's email and keep access
// after the real owner links Google or Apple. Linking into an existing user therefore needs a verified email (a reset link counts).
export function canLinkAccount(user: { emailVerified: boolean } | null, providerId: string): boolean {
  return user === null || providerId === 'credential' || user.emailVerified
}

// Codes Better Auth appends as ?error= when Google sign-in fails: its own implicit-link refusal, and our account hook's code.
export function oauthErrorText(code: string): string {
  return code === 'account_not_linked' || code === 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL' ? LINK_BLOCKED_MESSAGE : 'Đăng nhập Google không thành công, vui lòng thử lại.'
}
