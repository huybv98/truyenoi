import { contactEmail, INFO_PAGES, infoPage } from '@/lib/info-pages'

it('đủ 8 trang thông tin của footer, slug không trùng', () => {
  expect(INFO_PAGES.map((p) => p.slug)).toEqual(['huong-dan', 'cau-hoi', 'lien-he', 'dieu-khoan', 'bao-mat', 'ban-quyen', 'quy-dinh', 'xoa-tai-khoan'])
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
it('trang bảo mật nói thật về thông báo tới ứng dụng: đi qua Expo, các dịch vụ đọc được, truyện 18+ không ghi tên', () => {
  const app = infoPage('bao-mat')!.sections.find((s) => s.heading.startsWith('4.'))!.paras.find((p) => p.includes('Expo'))!
  for (const w of ['Google', 'Apple', 'đọc được', '18+']) expect(app).toContain(w)
})
it('địa chỉ nhận thông báo của ứng dụng: trang bảo mật và trang xóa tài khoản cùng nói giữ thêm bao lâu, không dùng từ chuyên môn', () => {
  expect(textOf('bao-mat')).toContain('loại máy (Android hay iOS)')
  expect(textOf('bao-mat')).toContain('Phiên đăng nhập bị xóa khi bạn đăng xuất, hoặc khoảng 30 ngày sau khi hết hạn.')
  const kept = infoPage('xoa-tai-khoan')!.sections.find((s) => s.heading === 'Dữ liệu được giữ lại')!.paras.join('\n')
  for (const t of [textOf('bao-mat'), kept]) {
    expect(t).toMatch(/địa chỉ (này|nhận thông báo).*tối đa 2 ngày/)
    expect(t).not.toMatch(/phiếu gửi/i)
  }
})
it('trang liên hệ và quy định chỉ đủ các chỗ báo cáo; trang xóa tài khoản nói cả báo cáo về mình', () => {
  for (const slug of ['lien-he', 'quy-dinh']) for (const w of ['"Báo cáo"', '"Báo cáo người này"', '"Báo cáo truyện"']) expect(textOf(slug), slug).toContain(w)
  expect(textOf('quy-dinh')).toContain('gỡ truyện')
  expect(infoPage('xoa-tai-khoan')!.sections.find((s) => s.heading === 'Dữ liệu bị xóa')!.paras.join('\n')).toContain('các báo cáo bạn đã gửi và các báo cáo về bạn')
})
it('trang hướng dẫn chỉ cách bật thông báo đẩy, kể cả trên iPhone', () => {
  const t = textOf('huong-dan')
  for (const w of ['Thông báo đẩy', 'Thêm vào MH chính', 'Trong ứng dụng']) expect(t).toContain(w)
})
it('trang xóa tài khoản: không phải bản nháp, đủ các bước, dữ liệu bị xóa, dữ liệu giữ lại và cách gửi email', () => {
  expect(infoPage('xoa-tai-khoan')).toMatchObject({ title: 'Xóa tài khoản', draft: false, contact: true })
  const t = textOf('xoa-tai-khoan')
  for (const w of ['Sửa hồ sơ', 'ứng dụng', 'tiến độ', 'bình luận', 'đánh giá', 'chương', 'Khiếu nại bản quyền', 'tối đa 7 ngày', 'gửi email', 'quản trị']) expect(t).toContain(w)
})
it('trang xóa tài khoản: người bị khóa không tự xóa được thì liên hệ quản trị viên', () => {
  expect(textOf('xoa-tai-khoan')).toMatch(/bị khóa.*liên hệ quản trị viên/)
})
it('mục 5 của chính sách bảo mật trỏ tới trang xóa tài khoản và nói khiếu nại được giữ lại', () => {
  const s = infoPage('bao-mat')!.sections.find((x) => x.heading.startsWith('5.'))!.paras.join('\n')
  expect(s).toContain('trang "Xóa tài khoản"')
  expect(s).toContain('Khiếu nại bản quyền')
})

it('chính sách bảo mật nói rõ tác giả thấy số đếm nào về người đọc', () => {
  expect(textOf('bao-mat')).toContain('Tác giả xem được số lượt đọc, số người theo dõi và số người đọc tới từng chương của truyện họ đăng. Đó chỉ là số đếm: tác giả không thấy ai đọc tới đâu.')
  expect(textOf('bao-mat')).toContain('cho tác giả biết số lượt đọc và số người đọc truyện của họ')
})
