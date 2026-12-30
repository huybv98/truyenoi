import { authorLabel, authorNameError, parseAuthorLabel } from '../src/author-name'

const group = (name: string) => ({ kind: 'group' as const, name })
const person = (name: string) => ({ kind: 'person' as const, name })

it('nhóm thêm chữ Nhóm, cá nhân giữ nguyên', () => {
  expect(authorLabel(group('Mây Trắng'))).toBe('Nhóm Mây Trắng')
  expect(authorLabel(person('Hạ Vy'))).toBe('Hạ Vy')
})
it('gõ sẵn chữ nhóm thì không lặp, kể cả chữ thường và Unicode tách dấu', () => {
  for (const n of ['Nhóm Mây Trắng', 'nhóm  Mây Trắng', 'NHÓM Mây Trắng', 'Nhóm Mây Trắng'.normalize('NFD')]) expect(authorLabel(group(n))).toBe('Nhóm Mây Trắng')
})
it('bỏ khoảng trắng thừa, xuống dòng và ký tự NUL', () => { expect(authorLabel(person('  Hạ\n Vy\0 '))).toBe('Hạ Vy') })
it('tách rồi ghép lại ra đúng tên cũ', () => {
  expect(parseAuthorLabel('Nhóm Mây Trắng')).toEqual(group('Mây Trắng'))
  expect(parseAuthorLabel('Hạ Vy')).toEqual(person('Hạ Vy'))
  // Too short to be a group name of its own, so the form can still save it unchanged.
  expect(parseAuthorLabel('Nhóm A')).toEqual(person('Nhóm A'))
  for (const l of ['Nhóm Mây Trắng', 'Hạ Vy', 'Nhóm A', 'Nhóm', 'Nhóm Nhóm Mây']) {
    expect(authorLabel(parseAuthorLabel(l))).toBe(l)
    expect(authorNameError(parseAuthorLabel(l))).toBeNull()
  }
})
it('dài 2–50 ký tự, không tính chữ Nhóm', () => {
  for (const a of [person(''), person('a'), person('x'.repeat(51)), group('Nhóm A'), group('Nhóm'), group(' nhóm '), group('x'.repeat(51))]) expect(authorNameError(a)).toBe('Tên tác giả dài 2–50 ký tự')
  for (const a of [person('ab'), group('x'.repeat(50)), group('Nhóm ab')]) expect(authorNameError(a)).toBeNull()
})
