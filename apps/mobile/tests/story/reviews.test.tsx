import { count, hold, json, on, requests, unauthenticated } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { settle } from '../lists'
import { button, detail, FAILED, link, open, PAGE, press, review, REVIEWS, serve, STORY, texts } from './screen'

const MINE = '/api/v1/me/reviews/mua-ha'
const own = review(99, { user: { id: 'minhan', name: 'Minh An', avatarUrl: null }, stars: 3, body: 'Của tôi' })
const read = { readChapter: 3, canReview: true }
const bodies = () => texts(/^(Nhận xét \d+|Của tôi.*)$/)
const sent = () => requests.filter((r) => r.route === `PUT ${MINE}`).map((r) => r.body)
const many = (total: number) => Array.from({ length: total }, (_, i) => review(i + 1))
const absent = (...names: string[]) => { for (const name of names) expect(screen.queryByRole('button', { name })).toBeNull() }

describe('đánh giá: chỉ khi canReview; tác giả không thấy ô chấm; sửa và xóa đánh giá của mình', () => {
  it.each([['chưa đọc: nhắc đọc trước', {}, 1], ['tác giả: không có gì', { isOwner: true }, 0], ['đã đọc mà không chấm được: không có gì', { readChapter: 2 }, 0]])('%s', async (_, viewer, hints) => {
    serve({ viewer })
    await open()
    expect(screen.queryAllByText('Đọc ít nhất 1 chương để chấm điểm.')).toHaveLength(hints)
    absent('Chấm điểm của bạn', 'Sửa', 'Xóa')
  })

  it('chấm điểm: cần số sao; lưu xong hiện ngay, báo, tải lại điểm của truyện', async () => {
    serve({ viewer: read })
    await open()
    await press('Chấm điểm của bạn')
    expect(screen.getByRole('header', { name: 'Chấm điểm truyện' })).toBeOnTheScreen()
    expect(button('Gửi đánh giá')).toBeDisabled()
    await press('4 sao')
    expect(button('4 sao')).toBeSelected()
    await fireEvent.changeText(screen.getByLabelText('Nhận xét (không bắt buộc)'), '  Hay  ')
    const saved = { ...own, stars: 4, body: 'Hay' }
    const reload = hold(STORY)
    on(`PUT ${MINE}`, () => json(saved))
    await press('Gửi đánh giá')
    expect(sent()).toEqual([{ stars: 4, body: 'Hay' }])
    // Before the story is loaded again.
    expect(screen.getByText('Đánh giá của bạn')).toBeOnTheScreen()
    expect(screen.getByText('Hay')).toBeOnTheScreen()
    expect(screen.getByText('Đã lưu đánh giá')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Chấm điểm truyện' })).toBeNull()
    await act(async () => reload(json(detail({ rating: 4, ratingCount: 1, viewer: { ...read, review: saved } }))))
    await settle(100)
    expect(texts(/lượt$/)).toEqual(['★ 4.0 · 1 lượt'])
    expect(count(REVIEWS)).toBe(2)
  })

  it('gửi lỗi: giữ chữ đã gõ, hiện lý do của máy chủ trong bảng; gửi lại được', async () => {
    serve({ viewer: read })
    await open()
    await press('Chấm điểm của bạn')
    await press('5 sao')
    await fireEvent.changeText(screen.getByLabelText('Nhận xét (không bắt buộc)'), 'Rất hay')
    on(`PUT ${MINE}`, () => json({ error: { code: 'RATE_LIMITED', message: 'Bạn thao tác quá nhanh.' } }, 429))
    await press('Gửi đánh giá')
    expect(screen.getByText('Bạn thao tác quá nhanh.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nhận xét (không bắt buộc)').props.value).toBe('Rất hay')
    expect(screen.queryByText(FAILED)).toBeNull()
    on(`PUT ${MINE}`, () => json(own))
    await press('Gửi đánh giá')
    expect(screen.queryByRole('header', { name: 'Chấm điểm truyện' })).toBeNull()
    expect(sent()).toHaveLength(2)
  })

  it('đang gửi thì bảng không đóng, để lỗi không mất cùng chữ đã gõ', async () => {
    serve({ viewer: read })
    await open()
    await press('Chấm điểm của bạn')
    await press('5 sao')
    const answer = hold(`PUT ${MINE}`)
    await press('Gửi đánh giá')
    await press('Đóng')
    expect(button('Hủy')).toBeDisabled()
    expect(screen.getByRole('header', { name: 'Chấm điểm truyện' })).toBeOnTheScreen()
    await act(async () => answer(json({}, 500)))
    await settle()
    await press('Đóng')
    expect(screen.queryByRole('header', { name: 'Chấm điểm truyện' })).toBeNull()
  })

  it('sửa: bắt đầu từ đánh giá cũ; đóng rồi mở lại thì bỏ chữ chưa gửi', async () => {
    serve({ viewer: { ...read, review: own } })
    await open()
    await press('Sửa')
    expect(screen.getByRole('header', { name: 'Sửa đánh giá' })).toBeOnTheScreen()
    expect(button('3 sao')).toBeSelected()
    const field = () => screen.getByLabelText('Nhận xét (không bắt buộc)')
    expect(field().props.value).toBe('Của tôi')
    await fireEvent.changeText(field(), 'x'.repeat(1801))
    expect(screen.getByText('1801/2000')).toBeOnTheScreen()
    await press('Hủy')
    await press('Sửa')
    expect(field().props.value).toBe('Của tôi')
  })

  it('không chấm được nữa mà có đánh giá cũ: chỉ còn Xóa', async () => {
    serve({ viewer: { review: own } })
    await open()
    absent('Sửa')
    expect(button('Xóa')).toBeOnTheScreen()
  })

  it('xóa: hỏi trước, Hủy thì thôi; lỗi thì giữ; xong thì mất và chấm lại được', async () => {
    let review_: typeof own | null = own
    serve({ viewer: { ...read, review: own } }, { reviews: [own, review(1)] })
    on(STORY, () => json(detail({ viewer: { ...read, review: review_ } })))
    await open()
    await press('Xóa')
    expect(screen.getByRole('header', { name: 'Xóa đánh giá của bạn?' })).toBeOnTheScreen()
    expect(screen.getByText('Số sao và nhận xét của bạn sẽ bị gỡ khỏi truyện này.')).toBeOnTheScreen()
    await press('Hủy')
    expect(count(`DELETE ${MINE}`)).toBe(0)
    expect(bodies()).toEqual(['Của tôi', 'Nhận xét 1'])

    const confirm = async () => {
      await press('Xóa')
      const inSheet = screen.getAllByRole('button', { name: 'Xóa' }).at(-1)!
      await fireEvent.press(inSheet)
      await settle(100)
    }
    on(`DELETE ${MINE}`, () => json({}, 500))
    await confirm()
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
    await press('Hủy')
    expect(bodies()).toEqual(['Của tôi', 'Nhận xét 1'])

    on(`DELETE ${MINE}`, () => { review_ = null; return new Response(null, { status: 204 }) })
    await confirm()
    expect(screen.getByText('Đã xóa đánh giá')).toBeOnTheScreen()
    // Not back among the others either, though the old list still holds it.
    expect(bodies()).toEqual(['Nhận xét 1'])
    expect(button('Chấm điểm của bạn')).toBeOnTheScreen()
  })

  it('phiên hết hạn khi gửi: về Đăng nhập, không có thông báo', async () => {
    serve({ viewer: { ...read, review: own } })
    await open()
    await press('Xóa')
    on(`DELETE ${MINE}`, unauthenticated)
    await fireEvent.press(screen.getAllByRole('button', { name: 'Xóa' }).at(-1)!)
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await settle(100)
    expect(texts(/Không thực hiện|Đã xóa/)).toEqual([])
  })
})

describe('đánh giá của người khác', () => {
  it('ba đánh giá mới nhất, của mình đứng riêng; Xem tất cả đếm theo máy chủ', async () => {
    serve({ rating: 4.2, ratingCount: 7, viewer: { ...read, review: own } }, { reviews: [review(1), own, ...many(5).slice(1)] })
    const app = await open()
    expect(texts(/lượt$/)).toEqual(['★ 4.2 · 7 lượt'])
    expect(bodies()).toEqual(['Của tôi', 'Nhận xét 1', 'Nhận xét 2', 'Nhận xét 3'])
    // Blocks can make the list shorter than the number of ratings.
    await fireEvent.press(link('Xem tất cả 6 đánh giá'))
    expect(app.getPathnameWithParams()).toBe(`${PAGE}/danh-gia`)
  })

  it('đúng ba đánh giá: không có Xem tất cả', async () => {
    serve({ ratingCount: 3 }, { reviews: many(3) })
    await open()
    expect(bodies()).toHaveLength(3)
    expect(screen.queryByRole('link', { name: /Xem tất cả/ })).toBeNull()
  })

  it('không tải được: báo ở đó, phần còn lại của trang vẫn dùng được; Thử lại', async () => {
    serve({ ratingCount: 2 }, { reviews: many(2) })
    on(REVIEWS, () => json({}, 400))
    await open()
    expect(screen.getByText('Không tải được đánh giá.')).toBeOnTheScreen()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
    serve({ ratingCount: 2 }, { reviews: many(2) })
    await press('Thử lại')
    await settle(100)
    expect(bodies()).toHaveLength(2)
  })
})

describe('màn mọi đánh giá', () => {
  const ALL = `${PAGE}/danh-gia`

  it('tên truyện, điểm, từng trang 20; đánh giá bị đẩy sang trang sau không hiện hai lần', async () => {
    serve({ title: 'Mùa Hạ', rating: 4.3, ratingCount: 25 }, { reviews: many(25) })
    await open(ALL)
    expect(screen.getByRole('header', { name: 'Đánh giá (25)' })).toBeOnTheScreen()
    expect(screen.getByText('Mùa Hạ · ★ 4.3')).toBeOnTheScreen()
    await settle(500)
    // Someone wrote one meanwhile, so number 20 is now also the first of page 2.
    serve({}, { reviews: [review(0), ...many(25)] })
    await press('Xem thêm đánh giá')
    await settle(500)
    const list = screen.getByTestId('reviews')
    expect((list.props.data as { id: string }[]).map(({ id }) => id)).toEqual(many(25).map(({ id }) => id))
    absent('Xem thêm đánh giá')
  })

  it('trang sau lỗi: giữ trang trước, Thử lại tải tiếp', async () => {
    serve({ ratingCount: 25 }, { reviews: many(25) })
    await open(ALL)
    on(REVIEWS, () => json({}, 400))
    await press('Xem thêm đánh giá')
    await settle(100)
    expect(screen.getByText('Không tải thêm được.')).toBeOnTheScreen()
    expect(screen.getByText('Nhận xét 1')).toBeOnTheScreen()
    serve({ ratingCount: 25 }, { reviews: many(25) })
    await press('Thử lại')
    await settle(100)
    expect(screen.getByTestId('reviews').props.data).toHaveLength(25)
  })

  it('chưa có đánh giá', async () => {
    serve({ rating: 0, ratingCount: 0, title: 'Mùa Hạ' })
    await open(ALL)
    expect(screen.getByText('Chưa có đánh giá nào.')).toBeOnTheScreen()
    // No score without a rating.
    expect(screen.getByText('Mùa Hạ')).toBeOnTheScreen()
  })

  it('không tải được trang đầu: lỗi có Thử lại, không phải "chưa có"', async () => {
    serve()
    on(REVIEWS, () => json({}, 400))
    await open(ALL)
    expect(screen.queryByText('Chưa có đánh giá nào.')).toBeNull()
    serve({}, { reviews: many(1) })
    await press('Thử lại')
    await settle(100)
    expect(screen.getByText('Nhận xét 1')).toBeOnTheScreen()
  })

  it('một đánh giá: số sao đọc được, thời gian, không có lời thì không để trống', async () => {
    jest.setSystemTime(new Date('2026-12-03T00:00:00.000Z'))
    serve({ ratingCount: 1 }, { reviews: [review(1, { body: '' })] })
    await open(ALL)
    const item = within(screen.getByTestId('review'))
    expect(item.getByRole('img', { name: '4 sao' })).toBeOnTheScreen()
    expect(item.getAllByText(/./).map((text) => text.children.join(''))).toEqual(['Người 1', '· 2 ngày trước'])
  })
})
