import { BINH, FEED, count, hold, json, on, requests, unauthenticated } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { USER_REPORT_REASONS } from '@truyenoi/api/content-report'
import type { Comment, Review } from '@truyenoi/api/types'
import { signOut } from '@/api/auth'
import { leaveApp, settle } from '../lists'
import { button, FAILED, open, PAGE, press, review, REVIEWS, serve, signInAs, texts } from '../story/screen'
import { modalOf } from '../ui/wrapper'
import { accept, ALL, back, BAD, bodies, comment, field, LIST, listOf, many, ME, refuse, SEND, sent, type, visit } from './screen'

const HOME = 'GET /api/v1/home'
const BLOCK = `PUT /api/v1/me/blocks/${BAD.id}`
const REPORT_USER = `POST /api/v1/users/${BAD.id}/report`
const THANKS = 'Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét.'
const done = () => new Response(null, { status: 204 })
const reviews = () => texts(/^Nhận xét \d+$/)
const rowOf = (testID: string, body: string) => within(screen.getAllByTestId(testID).find((item) => within(item).queryByText(body))!)
const menu = async (testID: string, body: string) => { await fireEvent.press(rowOf(testID, body).getByRole('button', { name: 'Tùy chọn' })); await settle() }

/** Another person's root and reply, the bad person's root (with a reply of someone else) and reply, and one's own. */
const COMMENTS: Comment[] = [
  comment(1, { replies: [comment(11, { user: BAD }), comment(12)] }),
  comment(2, { user: BAD, replies: [comment(21)] }),
  comment(3, { user: ME }),
]
const REVIEWS_: Review[] = [review(1), review(2, { user: BAD }), review(3)]
const seen = (list: Comment[]) => list.filter((c) => c.user.id !== BAD.id).map((c) => ({ ...c, replies: c.replies.filter((r) => r.user.id !== BAD.id) }))

/** The server takes the block: from then on its lists are without that person. */
const takeBlock = () => on(BLOCK, () => {
  on(LIST, listOf(seen(COMMENTS)))
  serve({ ratingCount: 3 }, { reviews: REVIEWS_.filter((r) => r.user.id !== BAD.id) })
  on(HOME, () => json(FEED))
  return done()
})
const start = async (url: string) => {
  serve({ ratingCount: 3 }, { reviews: REVIEWS_ })
  on(LIST, listOf(COMMENTS))
  on(HOME, () => json({ ...FEED, recentComments: [{ id: 'c2', userName: BAD.name, body: 'Lời 2', createdAt: '2026-12-01T00:00:00.000Z', story: { slug: 'mua-ha', title: 'Mùa Hạ', coverUrl: '/b.webp' }, chapterN: null }] }))
  return open(url)
}

it('không có Tùy chọn ở mục của mình, có ở mọi mục khác', async () => {
  await start(ALL)
  expect(rowOf('comment', 'Lời 3').queryByRole('button', { name: 'Tùy chọn' })).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Tùy chọn' })).toHaveLength(COMMENTS.length - 1 + 3)
  serve({ ratingCount: 2 }, { reviews: [review(1), review(9, { user: ME })] })
  await visit(`${PAGE}/danh-gia`)
  expect(rowOf('review', 'Nhận xét 1').getByRole('button', { name: 'Tùy chọn' })).toBeOnTheScreen()
  expect(rowOf('review', 'Nhận xét 9').queryByRole('button', { name: 'Tùy chọn' })).toBeNull()
})

describe.each([
  ['bình luận', ALL, 'comment', 'Lời 2', 'POST /api/v1/comments/c2/report'],
  ['đánh giá ở trang truyện', PAGE, 'review', 'Nhận xét 2', 'POST /api/v1/reviews/r2/report'],
  ['đánh giá ở màn mọi đánh giá', `${PAGE}/danh-gia`, 'review', 'Nhận xét 2', 'POST /api/v1/reviews/r2/report'],
])('báo cáo %s', (_, url, testID, body, route) => {
  it('gửi một lần với lý do của web; lần hai báo đã báo cáo, không gửi nữa', async () => {
    await start(url)
    await menu(testID, body)
    const answer = hold(route)
    await press('Báo cáo')
    expect(button('Báo cáo')).toBeDisabled()
    await act(async () => answer(done()))
    await settle(100)
    expect(requests.filter((r) => r.route === route).map((r) => r.body)).toEqual([{ reason: 'Nội dung không phù hợp' }])
    expect(screen.getByText('Đã gửi báo cáo')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Tùy chọn' })).toBeNull()

    // Longer than React Query remembers a request by itself. The toast is gone too, which has a "Đóng" of its own.
    await settle(6 * 60_000)
    await menu(testID, body)
    expect(button('Đã báo cáo')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Báo cáo' })).toBeNull()
    await press('Đóng')
    // Only that one.
    const other = testID === 'comment' ? 'Lời 1' : 'Nhận xét 1'
    await menu(testID, other)
    expect(button('Báo cáo')).toBeEnabled()
  })
})

it('đóng bảng khi đang gửi báo cáo rồi mở lại: không gửi được lần nữa', async () => {
  await start(ALL)
  await menu('comment', 'Lời 2')
  const answer = hold('POST /api/v1/comments/c2/report')
  await press('Báo cáo')
  await press('Đóng')
  await menu('comment', 'Lời 2')
  expect(button('Báo cáo')).toBeDisabled()
  await act(async () => answer(done()))
  await settle(100)
  expect(button('Đã báo cáo')).toBeDisabled()
})

it('báo cáo lỗi: nói trong bảng, gửi lại được; hết phiên thì không báo gì', async () => {
  await start(ALL)
  const route = 'POST /api/v1/comments/c2/report'
  await menu('comment', 'Lời 2')
  on(route, refuse(429, 'Bạn thao tác quá nhanh'))
  await press('Báo cáo')
  await settle(100)
  expect(screen.getAllByText(FAILED)).toHaveLength(1)
  expect(button('Báo cáo')).toBeEnabled()
  await settle(5000)
  on(route, unauthenticated)
  await press('Báo cáo')
  await screen.findByRole('header', { name: 'Đăng nhập' })
  await settle(100)
  expect(texts(/Không thực hiện|Đã gửi/)).toEqual([])
})

describe.each([
  ['bình luận', ALL, 'comment', 'Lời 2'],
  ['trả lời', ALL, 'comment', 'Lời 11'],
  ['đánh giá ở trang truyện', PAGE, 'review', 'Nhận xét 2'],
  ['đánh giá ở màn mọi đánh giá', `${PAGE}/danh-gia`, 'review', 'Nhận xét 2'],
])('báo cáo người viết %s', (_, url, testID, body) => {
  it('trong cùng một tờ: đủ lý do như web, gửi một lần; người đó ở mục nào cũng ghi đã báo cáo', async () => {
    await start(url)
    await menu(testID, body)
    const before = modalOf(button('Báo cáo người này'))
    await press('Báo cáo người này')
    // The same window: iOS may not show a second one that opens while the first closes.
    expect(modalOf(screen.getByRole('header', { name: 'Báo cáo Kiếm Khách' }))).toBe(before)
    expect(screen.queryByRole('header', { name: 'Tùy chọn' })).toBeNull()
    expect(screen.getByText('Người này không biết ai đã báo cáo.')).toBeOnTheScreen()
    expect(screen.getByText('Người này vi phạm điều gì?')).toBeOnTheScreen()
    expect(screen.getAllByRole('radio')).toHaveLength(USER_REPORT_REASONS.length)
    USER_REPORT_REASONS.forEach(({ label }, i) => expect(screen.getAllByRole('radio')[i]).toHaveTextContent(label))

    await press('Gửi báo cáo')
    expect(screen.getByText('Chọn một lý do')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Giả mạo người khác' }))
    const answer = hold(REPORT_USER)
    await press('Gửi báo cáo')
    await press('Đóng')
    expect(button('Gửi báo cáo')).toBeDisabled()
    await act(async () => answer(done()))
    await settle(100)
    expect(screen.getByText(THANKS)).toBeOnTheScreen()
    expect(requests.filter((r) => r.route === REPORT_USER).map((r) => r.body)).toEqual([{ reason: 'impersonate', note: null }])
    await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' }).at(-1)!)

    await settle(6 * 60_000)
    await visit(ALL)
    for (const item of ['Lời 2', 'Lời 11']) {
      await menu('comment', item)
      expect(button('Đã báo cáo người này')).toBeDisabled()
      // What the person wrote is another matter.
      expect(button('Báo cáo')).toBeEnabled()
      await press('Đóng')
    }
    await menu('comment', 'Lời 1')
    expect(button('Báo cáo người này')).toBeEnabled()
  })
})

it('báo cáo người viết bị lỗi: lý do và chữ đã gõ còn nguyên; đóng rồi mở lại thì về menu, tờ trống', async () => {
  await start(ALL)
  await menu('comment', 'Lời 2')
  await press('Báo cáo người này')
  const note = () => screen.getByLabelText('Ghi chú (không bắt buộc)')
  await fireEvent.press(screen.getByRole('radio', { name: 'Khác' }))
  await fireEvent.changeText(note(), ' đổi tên liên tục ')
  on(REPORT_USER, refuse(429, 'Bạn thao tác quá nhanh'))
  await press('Gửi báo cáo')
  expect(screen.getByText('Bạn thao tác quá nhanh')).toBeOnTheScreen()
  expect(screen.getByRole('radio', { name: 'Khác' })).toBeChecked()
  expect(note().props.value).toBe(' đổi tên liên tục ')
  await press('Đóng')
  await menu('comment', 'Lời 2')
  expect(button('Báo cáo người này')).toBeEnabled()
  await press('Báo cáo người này')
  expect(note().props.value).toBe('')
  expect(count(REPORT_USER)).toBe(1)
})

it('đăng xuất ngay sau khi báo cáo một người: không còn gì nhắc tới người đó, người sau báo cáo được', async () => {
  await start(ALL)
  await menu('comment', 'Lời 2')
  await press('Báo cáo người này')
  await fireEvent.press(screen.getByRole('radio', { name: 'Khác' }))
  on(REPORT_USER, done)
  await press('Gửi báo cáo')
  expect(screen.getByText(THANKS)).toBeOnTheScreen()
  await act(async () => { await signOut() })
  await settle(100)
  expect(texts(/Kiếm Khách|báo cáo/i)).toEqual([])
  await signInAs(BINH)
  await visit(ALL)
  await menu('comment', 'Lời 2')
  expect(button('Báo cáo người này')).toBeEnabled()
})

describe('chặn', () => {
  const ask = async (testID = 'comment', body = 'Lời 2') => { await menu(testID, body); await press(`Chặn ${BAD.name}`) }

  it('hỏi lại trước; Hủy thì không gửi gì, lần sau bắt đầu lại từ menu', async () => {
    await start(ALL)
    await ask()
    expect(screen.getByRole('header', { name: 'Chặn Kiếm Khách?' })).toBeOnTheScreen()
    expect(screen.getByText('Bạn sẽ không thấy bình luận và đánh giá của người này nữa.')).toBeOnTheScreen()
    await press('Hủy')
    expect(count(BLOCK)).toBe(0)
    expect(bodies()).toHaveLength(6)
    await menu('comment', 'Lời 2')
    expect(screen.getByRole('header', { name: 'Tùy chọn' })).toBeOnTheScreen()
  })

  it('bình luận, trả lời và đánh giá của người đó mất khỏi mọi danh sách đang mở, trang chủ tải lại', async () => {
    await start('/')
    await visit(PAGE)
    expect(reviews()).toEqual(['Nhận xét 1', 'Nhận xét 2', 'Nhận xét 3'])
    await visit(ALL)
    expect(count(HOME)).toBe(1)
    takeBlock()
    await ask()
    await press('Chặn')
    await settle(100)
    expect(bodies()).toEqual(['Lời 1', 'Lời 12', 'Lời 3'])
    expect(screen.getByRole('header', { name: 'Bình luận (3)' })).toBeOnTheScreen()
    // Names nobody: it can still be there when someone else signs in.
    expect(screen.getByText('Đã chặn người này')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Chặn Kiếm Khách?' })).toBeNull()
    await back()
    expect(reviews()).toEqual(['Nhận xét 1', 'Nhận xét 3'])
    expect(count(REVIEWS)).toBe(2)
    await back()
    expect(count(HOME)).toBe(2)
    expect(screen.queryByText('Kiếm Khách')).toBeNull()
  })

  it('từ một đánh giá, danh sách bình luận mở trước đó cũng đổi', async () => {
    await start(ALL)
    await visit(`${PAGE}/danh-gia`)
    takeBlock()
    await ask('review', 'Nhận xét 2')
    await press('Chặn')
    await settle(100)
    expect(reviews()).toEqual(['Nhận xét 1', 'Nhận xét 3'])
    await back()
    expect(bodies()).toEqual(['Lời 1', 'Lời 12', 'Lời 3'])
  })

  it('mất mạng ngay sau khi chặn: người đó vẫn biến mất, và danh sách tải lại khi có mạng', async () => {
    await start(PAGE)
    await visit(ALL)
    takeBlock()
    const block = hold(BLOCK)
    await ask()
    await press('Chặn')
    expect(button('Hủy')).toBeDisabled()
    for (const route of [LIST, REVIEWS, HOME]) on(route, () => json({}, 400))
    await act(async () => block(done()))
    await settle(100)
    expect(bodies()).toEqual(['Lời 1', 'Lời 12', 'Lời 3'])
    const before = count(LIST)
    takeBlock()
    on(LIST, listOf(seen(COMMENTS)))
    await leaveApp(1000)
    expect(count(LIST)).toBe(before + 1)
    await back()
    expect(reviews()).toEqual(['Nhận xét 1', 'Nhận xét 3'])
  })

  it.each([
    ['bản tải lại', async () => { await leaveApp(61_000) }, ''],
    ['lần tải đầu của kiểu xếp khác', async () => { await press('Nổi bật') }, 'top'],
  ])('câu trả lời cũ tới sau khi chặn (%s) không đưa người đó trở lại', async (_, reload, sort) => {
    await start(ALL)
    const block = hold(BLOCK)
    await ask()
    await press('Chặn')
    await press('Đóng')
    const old = hold(LIST)
    await reload()
    on(LIST, listOf(seen(COMMENTS)))
    await act(async () => block(done()))
    await settle(100)
    await act(async () => old(listOf(COMMENTS)({ url: `http://x/?sort=${sort}` })))
    await settle(100)
    expect(bodies()).toEqual(['Lời 1', 'Lời 12', 'Lời 3'])
  })

  describe('khi đang trả lời: chặn người đó thì thôi trả lời, chữ đã gõ còn nguyên', () => {
    const replyTo = async (body: string) => {
      await fireEvent.press(rowOf('comment', body).getByRole('button', { name: 'Trả lời' }))
      await type('chữ đã gõ')
    }
    const hint = () => screen.queryByText(/^Đang trả lời/)
    const block = async (testID?: string, body?: string) => {
      takeBlock()
      await ask(testID, body)
      await press('Chặn')
      await settle(100)
    }

    // The last one is written by someone else, but its thread goes with its root.
    it.each([['gốc của người đó', 'Lời 2'], ['trả lời của người đó dưới gốc của người khác', 'Lời 11'], ['trả lời của người khác dưới gốc của người đó', 'Lời 21']])('%s', async (_, body) => {
      await start(ALL)
      await replyTo(body)
      expect(hint()).toBeOnTheScreen()
      await block()
      expect(hint()).toBeNull()
      expect(field().props.value).toBe('chữ đã gõ')
      // It is a comment of its own now, and stands where the person sees it.
      on(SEND, accept('m1'))
      await press('Gửi')
      expect(sent()).toEqual([{ body: 'chữ đã gõ' }])
      expect(bodies()).toEqual(['chữ đã gõ', 'Lời 1', 'Lời 12', 'Lời 3'])
      expect(screen.getByRole('header', { name: 'Bình luận (4)' })).toBeOnTheScreen()
    })

    it('chặn từ một đánh giá ở trang truyện, khi màn bình luận nằm bên dưới', async () => {
      await start(ALL)
      await replyTo('Lời 2')
      await visit(PAGE)
      await block('review', 'Nhận xét 2')
      await back()
      expect(field().props.value).toBe('chữ đã gõ')
      expect(hint()).toBeNull()
    })

    it('chặn người khác, hay đổi kiểu xếp làm mục đó nằm ở trang sau: vẫn đang trả lời', async () => {
      await start(ALL)
      await replyTo('Lời 1')
      await block()
      expect(hint()).toHaveTextContent('Đang trả lời Người 1')
      on(LIST, listOf(many(25).map((c) => (c.id === 'c1' ? c : { ...c, likes: 5 }))))
      await press('Nổi bật')
      await settle(100)
      expect(bodies()).not.toContain('Lời 1')
      expect(hint()).toHaveTextContent('Đang trả lời Người 1')
      on(SEND, accept('m1'))
      await press('Gửi')
      expect(sent()).toEqual([{ body: 'chữ đã gõ', parentId: 'c1' }])
    })

    it('đã bỏ chặn người đó thì trả lời được lại', async () => {
      await start(ALL)
      await block()
      on(LIST, listOf(COMMENTS))
      await leaveApp(61_000)
      await settle(100)
      await replyTo('Lời 2')
      expect(hint()).toHaveTextContent('Đang trả lời Kiếm Khách')
    })
  })

  it.each([[409, 'Bạn đã chặn tối đa 500 người'], [404, 'Không tìm thấy người dùng']])('máy chủ từ chối (%i): hiện lời của máy chủ, danh sách giữ nguyên', async (status, message) => {
    await start(ALL)
    on(BLOCK, refuse(status, message))
    await ask()
    await press('Chặn')
    await settle(100)
    expect(screen.getByText(message)).toBeOnTheScreen()
    await press('Hủy')
    expect(bodies()).toHaveLength(6)
    expect(count(LIST)).toBe(1)
  })
})
