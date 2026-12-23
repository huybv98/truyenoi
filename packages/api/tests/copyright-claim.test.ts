import { claimErrors, normalizeClaim } from '../src/copyright-claim'

const ok = { name: 'Trần Văn Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc.', evidenceUrl: '', confirm: true }

it('hợp lệ thì không có lỗi; link rỗng là không có, mọi trường trim', () => {
  expect(claimErrors(ok)).toEqual({})
  expect(normalizeClaim({ ...ok, name: '  An  ', email: ' a@b.vn ', evidenceUrl: '  ' })).toEqual({ name: 'An', email: 'a@b.vn', description: ok.description, evidenceUrl: null })
})
it('biên độ dài, email, link và ô xác nhận', () => {
  expect(claimErrors({ ...ok, name: 'A', description: 'x'.repeat(9) })).toEqual({ name: 'Họ tên dài 2–100 ký tự', description: 'Mô tả dài 10–2000 ký tự' })
  expect(claimErrors({ ...ok, name: 'A'.repeat(100), description: 'x'.repeat(2000) })).toEqual({})
  expect(claimErrors({ ...ok, name: 'A'.repeat(101), description: 'x'.repeat(2001) })).toMatchObject({ name: expect.any(String), description: expect.any(String) })
  for (const email of ['x', 'a@b', 'a b@c.d', `${'a'.repeat(196)}@b.vn`]) expect(claimErrors({ ...ok, email })).toEqual({ email: 'Nhập email liên hệ hợp lệ' })
  for (const evidenceUrl of ['javascript:alert(1)', 'ftp://x.vn/a', 'không phải link']) expect(claimErrors({ ...ok, evidenceUrl })).toEqual({ evidenceUrl: 'Nhập link http:// hoặc https://' })
  expect(claimErrors({ ...ok, evidenceUrl: 'https://example.com/goc' })).toEqual({})
  expect(claimErrors({ ...ok, confirm: false })).toEqual({ confirm: 'Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền' })
})
