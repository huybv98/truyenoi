export const LINK_BLOCKED_MESSAGE = 'Email này đã đăng ký bằng mật khẩu nhưng chưa xác nhận. Hãy dùng "Quên mật khẩu" để lấy lại tài khoản rồi nối Google.'

// Sign-up does not prove email ownership yet, so a squatter could pre-register someone's email and keep access
// after the real owner links Google. Linking into an existing user therefore needs a verified email (a reset link counts).
export function canLinkAccount(user: { emailVerified: boolean } | null, providerId: string): boolean {
  return user === null || providerId === 'credential' || user.emailVerified
}
