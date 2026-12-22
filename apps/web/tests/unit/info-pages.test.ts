import { contactEmail, INFO_PAGES, infoPage } from '@/lib/info-pages'

it('đủ 7 trang thông tin của footer, slug không trùng', () => {
  expect(INFO_PAGES.map((p) => p.slug)).toEqual(['huong-dan', 'cau-hoi', 'lien-he', 'dieu-khoan', 'bao-mat', 'ban-quyen', 'quy-dinh'])
  for (const p of INFO_PAGES) expect(p.sections.length, p.slug).toBeGreaterThan(0)
})

it('chỉ các trang pháp lý là bản nháp cần chủ dự án rà lại', () => {
  expect(INFO_PAGES.filter((p) => p.draft).map((p) => p.slug)).toEqual(['dieu-khoan', 'bao-mat', 'ban-quyen', 'quy-dinh'])
})

it('tìm trang theo slug, không có thì null', () => {
  expect(infoPage('lien-he')?.title).toBe('Liên hệ')
  expect(infoPage('khong-co')).toBeNull()
})

it('email liên hệ lấy từ CONTACT_EMAIL, rỗng thì null', () => {
  expect(contactEmail({ CONTACT_EMAIL: ' hotro@vidu.vn ' })).toBe('hotro@vidu.vn')
  expect(contactEmail({ CONTACT_EMAIL: '' })).toBeNull()
  expect(contactEmail({})).toBeNull()
})

const textOf = (slug: string) => infoPage(slug)!.sections.flatMap((s) => s.paras).join('\n')
it('trang bảo mật nói rõ thông báo đẩy đi qua hãng nào và email tóm tắt', () => {
  const t = textOf('bao-mat')
  for (const w of ['thông báo đẩy', 'Google', 'Mozilla', 'Apple', 'Microsoft', 'email tóm tắt']) expect(t).toContain(w)
})
it('trang hướng dẫn chỉ cách bật thông báo đẩy, kể cả trên iPhone', () => {
  const t = textOf('huong-dan')
  for (const w of ['Thông báo đẩy', 'Thêm vào MH chính']) expect(t).toContain(w)
})
