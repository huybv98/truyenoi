import { canLinkAccount, LINK_BLOCKED_MESSAGE, oauthErrorText } from '@/server/auth-policy'

it('tài khoản mới hoặc đã xác nhận thì nối được', () => {
  expect(canLinkAccount(null, 'google')).toBe(true)
  expect(canLinkAccount({ emailVerified: true }, 'google')).toBe(true)
})
it('tài khoản mật khẩu chưa xác nhận thì không nối Google', () => {
  expect(canLinkAccount({ emailVerified: false }, 'google')).toBe(false)
})
it('Apple cùng luật với Google, và câu báo đúng cho cả hai', () => {
  expect(canLinkAccount({ emailVerified: false }, 'apple')).toBe(false)
  expect(canLinkAccount({ emailVerified: true }, 'apple')).toBe(true)
  expect(LINK_BLOCKED_MESSAGE).not.toMatch(/Google|Apple/)
})
it('tạo tài khoản mật khẩu luôn được', () => {
  expect(canLinkAccount({ emailVerified: false }, 'credential')).toBe(true)
})

it.each(['account_not_linked', 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL'])('lỗi Google %s hiện câu hướng dẫn lấy lại tài khoản', (code) => {
  expect(oauthErrorText(code)).toBe(LINK_BLOCKED_MESSAGE)
})
it('lỗi Google khác hiện câu chung', () => {
  expect(oauthErrorText('state_not_found')).toBe('Đăng nhập Google không thành công, vui lòng thử lại.')
})
