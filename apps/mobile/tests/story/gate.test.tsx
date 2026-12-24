import { AN, count, hold, json, offline, on, online, pageOf, requests, stories, story } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { leaveApp, settle } from '../lists'
import { button, CHAPTERS, detail, link, open, PAGE, press, review, REVIEWS, serve, STORY, texts } from './screen'

const ME = 'GET /api/v1/me'
const GATE = 'Truyện có nội dung 18+. Bật "Hiện truyện 18+" trong mục Tôi trên trang web để xem.'
const showAdult = (on_: boolean) => on(ME, () => json({ ...AN, showAdult: on_ }))
const missing = () => json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy truyện' } }, 404)

describe.each([['trang truyện', PAGE], ['mọi đánh giá', `${PAGE}/danh-gia`]])('màn chắn 18+, %s', (_, page) => {
  it('truyện 18+ khi chưa bật: màn chắn có Quay lại và câu chỉ dẫn bật trên web, không có nút bật', async () => {
    serve({ adult: true, title: 'Truyện kín' }, { reviews: [review(1)] })
    await open(page)
    expect(screen.getByText(GATE)).toBeOnTheScreen()
    // Besides the header bar there is only the way back.
    expect(screen.getAllByRole('button').map((b) => (b.props.accessibilityLabel as string | undefined) ?? '')).toEqual(['Tìm kiếm', 'Đổi sáng / tối', 'Thông báo', 'Quay lại'])
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByText('Truyện kín')).toBeNull()
    // Nothing that belongs to the story is asked for: a chapter would count as read.
    expect(requests.map((r) => r.route).filter((route) => route.startsWith(`${STORY}/`))).toEqual([])
    await press('Quay lại')
    expect(screen).toHavePathname('/')
  })

  it('đã bật thì vào thẳng', async () => {
    showAdult(true)
    serve({ adult: true }, { reviews: [review(1)] })
    await open(page)
    expect(screen.queryByText(GATE)).toBeNull()
    expect(count(REVIEWS)).toBe(1)
  })
})

it('Quay lại về màn trước đó', async () => {
  serve({ adult: true })
  await open('/toi')
  await act(async () => router.push(PAGE as '/toi'))
  await settle(100)
  await press('Quay lại')
  expect(screen).toHavePathname('/toi')
})

describe('bật trên web trong lúc app đang mở', () => {
  it('trước khi mở truyện: màn chắn hỏi lại và tự mở', async () => {
    serve({ adult: true })
    await open('/toi')
    showAdult(true)
    await act(async () => router.push(PAGE as '/toi'))
    await settle(200)
    expect(screen.queryByText(GATE)).toBeNull()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
  })

  it('trong lúc màn chắn đang hiện: quay lại app thì tự mở, app không dựng lại từ đầu', async () => {
    serve({ adult: true })
    await open('/toi')
    await act(async () => router.push(PAGE as '/toi'))
    await settle(200)
    expect(screen.getByText(GATE)).toBeOnTheScreen()
    showAdult(true)
    await leaveApp(5000)
    await settle(200)
    expect(screen.queryByText(GATE)).toBeNull()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
    // Still on the screen it was opened from, and the story is not loaded again.
    expect(count(STORY)).toBe(1)
    await act(async () => router.back())
    expect(screen).toHavePathname('/toi')
  })

  it('mất mạng khi hỏi lại: không đăng xuất ai, màn chắn vẫn đó, có mạng thì mở', async () => {
    serve({ adult: true })
    await open()
    offline()
    await leaveApp(5000)
    await settle(8000)
    expect(screen.getByText(GATE)).toBeOnTheScreen()
    expect(screen).toHavePathname(PAGE)
    online()
    showAdult(true)
    await leaveApp(5000)
    await settle(200)
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
  })

  it('màn chắn đang hiện: mỗi lần quay lại app chỉ hỏi một lần', async () => {
    serve({ adult: true })
    await open()
    const before = count(ME)
    await leaveApp(5000)
    expect(count(ME)).toBe(before + 1)
  })
})

describe('tắt trên web trong lúc app đang mở', () => {
  it.each([['trang truyện', PAGE], ['mọi đánh giá', `${PAGE}/danh-gia`]])('%s 18+ đang mở: quay lại app thì thành màn chắn; bật lại thì mở', async (_, page) => {
    showAdult(true)
    serve({ adult: true }, { reviews: [review(1)] })
    await open(page)
    expect(screen.queryByText(GATE)).toBeNull()
    showAdult(false)
    await leaveApp(5000)
    await settle(200)
    expect(screen.getByText(GATE)).toBeOnTheScreen()
    expect(screen.queryByText('Nhận xét 1')).toBeNull()
    showAdult(true)
    await leaveApp(5000)
    await settle(200)
    expect(screen.queryByText(GATE)).toBeNull()
  })

  it('mất mạng khi quay lại, rồi có mạng mà không có gì đổi: truyện vẫn mở, màn không dựng lại', async () => {
    showAdult(true)
    serve({ adult: true })
    await open(`${PAGE}?tab=chapters`)
    const typed = () => screen.getByLabelText('Tìm chương').props.value as string
    await fireEvent.changeText(screen.getByLabelText('Tìm chương'), 'đang gõ')
    offline()
    await leaveApp(5000)
    await settle(8000)
    expect(screen).toHavePathname(PAGE)
    // A new screen would start with an empty field.
    expect(typed()).toBe('đang gõ')
    online()
    const before = count(ME)
    await leaveApp(5000)
    await settle(200)
    expect(count(ME)).toBe(before + 1)
    expect(typed()).toBe('đang gõ')
  })
})

describe('truyện không còn', () => {
  it('truyện không còn: màn không tìm thấy có gợi ý, không phải lỗi mạng', async () => {
    on(STORY, missing)
    on('GET /api/v1/stories', (req) => pageOf(new URL(req.url).searchParams.get('q') === 'mua ha' ? stories(2) : [])(req))
    const app = await open()
    expect(screen.getByRole('header', { name: 'Không tìm thấy trang' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()
    expect(screen.getByText('Có thể bạn đang tìm')).toBeOnTheScreen()
    // Asked once: a missing story does not come back by asking again.
    expect(count(STORY)).toBe(1)
    on('GET /api/v1/stories/truyen-2', () => json({ ...detail(), slug: 'truyen-2', title: 'Truyện 2' }))
    for (const part of ['related', 'reviews']) on(`GET /api/v1/stories/truyen-2/${part}`, () => json({}, 400))
    await fireEvent.press(link('Truyện 2'))
    await settle(100)
    // In the place of the page that does not exist: back must not lead there.
    expect(app.getPathnameWithParams()).toBe('/truyen/truyen-2')
    expect(router.canGoBack()).toBe(false)
  })

  it('không có truyện nào giống, hay không tìm được: chỉ còn Về trang chủ', async () => {
    on(STORY, missing)
    on('GET /api/v1/stories', () => json({}, 400))
    await open()
    expect(screen.queryByText('Có thể bạn đang tìm')).toBeNull()
    await press('Về trang chủ')
    expect(screen).toHavePathname('/')
  })

  it('truyện bị gỡ lúc đang xem: quay lại sau hơn một phút thì thấy không tìm thấy', async () => {
    serve()
    await open()
    on(STORY, missing)
    on('GET /api/v1/stories', pageOf([story(1)]))
    await leaveApp(61_000)
    await settle(200)
    expect(screen.getByRole('header', { name: 'Không tìm thấy trang' })).toBeOnTheScreen()
  })
})

describe('đang tải và lỗi', () => {
  it('đang tải: khung chờ, chưa hỏi gì khác về truyện', async () => {
    serve()
    const answer = hold(STORY)
    await open()
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    expect(count(REVIEWS) + count(CHAPTERS)).toBe(0)
    await act(async () => answer(json(detail())))
    await settle(100)
    await settle(100)
    expect(screen.queryByLabelText('Đang tải')).toBeNull()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
  })

  it('mất mạng: lỗi có Thử lại, không phải "không tìm thấy"; thử lại thì hiện', async () => {
    serve({ title: 'Mùa Hạ' })
    on(STORY, () => { throw new TypeError('Network request failed') })
    await open()
    await settle(8000)
    expect(texts(/Không tìm thấy/)).toEqual([])
    serve({ title: 'Mùa Hạ' })
    await fireEvent.press(button('Thử lại'))
    await settle(200)
    expect(screen.getByRole('header', { name: 'Mùa Hạ' })).toBeOnTheScreen()
  })
})
