import { applicationErrors, normalizeApplication, reapplyAt } from '../src/author-application'

const ok = { penName: 'Ngọc Bảo', intro: 'Tôi viết truyện ngắn.', sampleUrl: '' }

it('đơn hợp lệ không có lỗi; khoảng trắng hai đầu bị bỏ; link rỗng là không có', () => {
  expect(applicationErrors(ok)).toEqual({})
  expect(normalizeApplication({ penName: '  Ngọc Bảo ', intro: ' Tôi viết truyện ngắn. ', sampleUrl: '  ' })).toEqual({ penName: 'Ngọc Bảo', intro: 'Tôi viết truyện ngắn.', sampleUrl: null })
  expect(normalizeApplication({ ...ok, sampleUrl: undefined }).sampleUrl).toBeNull()
})
it('bút danh 2–50, giới thiệu 10–1000 ký tự sau khi bỏ khoảng trắng', () => {
  expect(applicationErrors({ ...ok, penName: ' a ' })).toEqual({ penName: 'Bút danh dài 2–50 ký tự' })
  expect(applicationErrors({ ...ok, penName: 'ab' })).toEqual({})
  expect(applicationErrors({ ...ok, penName: 'x'.repeat(51) })).toEqual({ penName: 'Bút danh dài 2–50 ký tự' })
  expect(applicationErrors({ ...ok, intro: '123456789 ' })).toEqual({ intro: 'Giới thiệu dài 10–1000 ký tự' })
  expect(applicationErrors({ ...ok, intro: 'x'.repeat(1000) })).toEqual({})
  expect(applicationErrors({ ...ok, intro: 'x'.repeat(1001) })).toEqual({ intro: 'Giới thiệu dài 10–1000 ký tự' })
})
it('link mẫu chỉ nhận http và https', () => {
  for (const u of ['https://example.com/truyen', 'http://a.vn']) expect(applicationErrors({ ...ok, sampleUrl: u })).toEqual({})
  for (const u of ['ftp://a.vn/x', 'javascript:alert(1)', 'example.com', `https://a.vn/${'x'.repeat(500)}`]) {
    expect(applicationErrors({ ...ok, sampleUrl: u })).toEqual({ sampleUrl: 'Nhập link http:// hoặc https://' })
  }
})
it('gửi lại được sau đúng 7 ngày kể từ lúc bị từ chối', () => {
  expect(reapplyAt('2026-12-01T10:00:00.000Z')).toBe('2026-12-08T10:00:00.000Z')
})
