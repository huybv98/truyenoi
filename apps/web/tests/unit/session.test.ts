import { safeNext } from '@/server/session'

it('next ngoài trang bị bỏ', () => {
  expect(safeNext('https://evil.com')).toBe('/')
  expect(safeNext('//evil.com')).toBe('/')
  expect(safeNext('/tu-truyen')).toBe('/tu-truyen')
  expect(safeNext('/truyen/a?x=1#h')).toBe('/truyen/a?x=1#h')
  expect(safeNext(null)).toBe('/')
  expect(safeNext('')).toBe('/')
  expect(safeNext('tu-truyen')).toBe('/')
})
it('chặn dấu gạch ngược và ký tự điều khiển', () => {
  expect(safeNext('/\\evil.com')).toBe('/')
  expect(safeNext('/\tevil.com')).toBe('/')
  expect(safeNext('/a\nb')).toBe('/')
})
it('/%2F%2Fevil.com là đường dẫn nội bộ an toàn', () => {
  expect(safeNext('/%2F%2Fevil.com')).toBe('/%2F%2Fevil.com')
})
