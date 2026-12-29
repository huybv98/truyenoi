import { NAME_MAX } from '@truyenoi/api/account'
import { canLinkAccount, LINK_BLOCKED_MESSAGE, oauthErrorText, providerName } from '@/server/auth-policy'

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
it('Google vào tài khoản bị khóa: trang đăng nhập hiện câu báo khóa', () => {
  expect(oauthErrorText('ACCOUNT_BANNED')).toBe('Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.')
})
it('lỗi Google khác hiện câu chung', () => {
  expect(oauthErrorText('state_not_found')).toBe('Đăng nhập Google không thành công, vui lòng thử lại.')
})

it.each<[string, string | undefined, string]>([
  ['tên thường, bỏ khoảng trắng hai đầu', '  Lê Thị Hoa ', 'Lê Thị Hoa'],
  ['ký tự điều khiển, đảo chiều chữ, độ rộng 0', 'Lê\u0000 \u202eHoa\u200b\ufeff\n', 'Lê Hoa'],
  ['nửa cặp surrogate', 'Hoa\ud83d Lê', 'Hoa Lê'],
  ['dấu tiếng Việt viết rời thành chữ liền', 'Lê Thị Hoa'.normalize('NFD'), 'Lê Thị Hoa'],
  ['emoji ghép bằng ZWJ giữ nguyên', 'Hoa 👩‍💻 👩🏽‍💻 ❤️‍🔥', 'Hoa 👩‍💻 👩🏽‍💻 ❤️‍🔥'],
  ['ZWJ đứng một mình không phải là tên', '\u200d\u200d\u200d', 'Bạn đọc'],
  ['không có tên', undefined, 'Bạn đọc'],
  ['một chữ, ngắn hơn mức hồ sơ cho phép', 'Ý', 'Bạn đọc'],
])('tên từ Google, Apple: %s', (_, raw, want) => {
  expect(providerName(raw)).toBe(want)
})
it('tên quá dài bị cắt ở ranh giới chữ, không cắt đôi emoji', () => {
  expect(providerName('x'.repeat(80))).toBe('x'.repeat(NAME_MAX))
  expect(providerName(`${'x'.repeat(NAME_MAX - 1)}😀`)).toBe('x'.repeat(NAME_MAX - 1))
  expect(providerName(`${'x'.repeat(NAME_MAX - 3)}👩‍💻`)).toBe('x'.repeat(NAME_MAX - 3))
  expect(providerName(`${'x'.repeat(NAME_MAX - 1)} y`)).toBe('x'.repeat(NAME_MAX - 1))
})
