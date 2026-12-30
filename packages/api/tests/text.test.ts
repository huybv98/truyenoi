import { authorRefOf, norm, slugify } from '../src/text'

it('norm bỏ dấu', () => { expect(norm('  KIẾM   Tâm ')).toBe('kiem tam'); expect(norm('Đế Vương')).toBe('de vuong') })
it('slugify', () => { expect(slugify('Kiếm Tâm Vấn Đạo')).toBe('kiem-tam-van-dao') })

it('norm: Đ đứng riêng, NFD, đ hoa/thường', () => {
  expect(norm('Đ')).toBe('d')
  expect(norm('đ')).toBe('d')
  expect(norm('Ke\u0302\u0301 To\u0302\u0301')).toBe('ke to') // NFD input
})
it('slugify: tiêu đề khác nhau cho slug khác nhau', () => {
  const titles = ['Kiếm Tâm', 'Kiếm Tâm Vấn Đạo', 'Đế Vương']
  expect(new Set(titles.map(slugify)).size).toBe(titles.length)
})
it('authorRefOf: tên không có chữ Latin vẫn có mã riêng', () => {
  expect(authorRefOf('Hạ Vy').id).toBe('a-ha-vy')
  expect(authorRefOf('墨香').id).not.toBe(authorRefOf('天蚕').id)
  // The word before a group's name, or a digit, is not enough to tell two of them apart.
  expect(authorRefOf('Nhóm 墨香').id).not.toBe(authorRefOf('Nhóm 天蚕').id)
  expect(authorRefOf('김영하 2').id).not.toBe(authorRefOf('天蚕 2').id)
  expect(authorRefOf('Nhóm Mây Trắng 2').id).toBe('a-nhom-may-trang-2')
})
