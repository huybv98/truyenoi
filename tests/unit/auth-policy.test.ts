import { canLinkAccount } from '@/server/auth-policy'

it('tài khoản mới hoặc đã xác nhận thì nối được', () => {
  expect(canLinkAccount(null, 'google')).toBe(true)
  expect(canLinkAccount({ emailVerified: true }, 'google')).toBe(true)
})
it('tài khoản mật khẩu chưa xác nhận thì không nối Google', () => {
  expect(canLinkAccount({ emailVerified: false }, 'google')).toBe(false)
})
it('tạo tài khoản mật khẩu luôn được', () => {
  expect(canLinkAccount({ emailVerified: false }, 'credential')).toBe(true)
})
