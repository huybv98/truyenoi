import { authErrorText } from '../src/auth-errors'

it.each([
  ['INVALID_EMAIL_OR_PASSWORD', 'Email hoặc mật khẩu không đúng.'],
  ['USER_ALREADY_EXISTS', 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".'],
  ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".'],
  ['PASSWORD_TOO_SHORT', 'Mật khẩu cần ít nhất 8 ký tự.'],
  ['PASSWORD_TOO_LONG', 'Mật khẩu tối đa 128 ký tự.'],
  ['INVALID_EMAIL', 'Email không hợp lệ.'],
  ['INVALID_TOKEN', 'Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.'],
  ['ACCOUNT_BANNED', 'Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.'],
  ['SOMETHING_ELSE', 'Có lỗi xảy ra, vui lòng thử lại'],
])('mã %s', (code, text) => expect(authErrorText({ status: 400, code })).toBe(text))

it('429 luôn là câu thao tác quá nhanh, kể cả khi có mã khác', () => {
  expect(authErrorText({ status: 429, code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.')
  expect(authErrorText({ status: 429 })).toBe('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.')
})

// Better Auth's own schema rejects addresses the browser's type="email" accepts (a one-letter TLD such as a@b.c).
it('VALIDATION_ERROR về email là câu email không hợp lệ; lỗi kiểm tra khác giữ câu chung', () => {
  expect(authErrorText({ status: 400, code: 'VALIDATION_ERROR', message: '[body.email] Invalid email address' })).toBe('Email không hợp lệ.')
  expect(authErrorText({ status: 400, code: 'VALIDATION_ERROR', message: '[body.newPassword] Expected string' })).toBe('Có lỗi xảy ra, vui lòng thử lại')
})
