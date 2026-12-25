import { nameError, sameEmail } from '../src/account'

it('tên hiển thị 2–50 ký tự, không tính khoảng trắng hai đầu', () => {
  for (const name of ['An', '  An  ', 'a'.repeat(50)]) expect(nameError(name)).toBeNull()
  for (const name of ['', ' a ', 'a'.repeat(51)]) expect(nameError(name)).toBe('Tên hiển thị dài 2–50 ký tự')
})
it('email gõ lại: bỏ khoảng trắng hai đầu, không phân biệt hoa thường, khác một chữ là khác', () => {
  expect(sameEmail(' An@Example.com ', 'an@example.com')).toBe(true)
  expect(sameEmail('an@example.co', 'an@example.com')).toBe(false)
  expect(sameEmail('', 'an@example.com')).toBe(false)
})
