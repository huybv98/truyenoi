import { count, json, on, pageOf, requests, stored, story } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { depth } from '../depth'
import { settle } from '../lists'

const STORIES = 'GET /api/v1/stories'
const AUTHORS = 'GET /api/v1/authors'
const FOUND = ['Kiếm Tâm Vấn Đạo', 'Kiếm Hiệp', 'Huyết Kiếm Ca', 'Kiếm Khách', 'Kiếm Lai', 'Kiếm Thần'].map((title, i) => story(i + 1, { title }))
const WRITERS = ['Kiếm Sĩ', 'Kiếm Vũ', 'Lăng Kiếm', 'Kiếm Anh'].map((name, i) => ({ id: `a${i}`, name }))

let app: RenderRouterResult
async function open() {
  await stored('minhan')
  // Too many of both: the server decides how many it sends, the screen how many it shows.
  on(STORIES, () => json({ items: FOUND, page: 1, pageSize: 6, total: 6, hasMore: false }))
  on(AUTHORS, () => json(WRITERS))
  // What the story screen shows is not asked here, only that a story opens in its place.
  app = await renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': () => null } })
  await settle(100)
  await fireEvent.press(screen.getByRole('button', { name: 'Tìm kiếm' }))
  await settle(100)
}
const field = () => screen.getByLabelText('Tìm truyện, tác giả')
const type = (text: string) => fireEvent.changeText(field(), text)
const rows = () => screen.queryAllByRole('link').map((row) => row.props.accessibilityLabel as string)
const urls = () => requests.filter((r) => r.route === STORIES || r.route === AUTHORS).map((r) => r.url.replace(/^.*\/api\/v1/, ''))
/** Until the question is asked, and then until its answer is on the screen. */
const suggested = async () => { await settle(250); await settle(100) }

it('nút Tìm kiếm mở màn tìm, con trỏ đã ở trong ô; chạm đúp chỉ mở một màn', async () => {
  await open()
  expect(screen).toHavePathname('/tim-kiem')
  expect(field().props.autoFocus).toBe(true)
  expect(depth(app)).toBe(1)
  await act(async () => router.back())
  const button = screen.getByRole('button', { name: 'Tìm kiếm' })
  await fireEvent.press(button)
  await fireEvent.press(button)
  await settle(100)
  expect(depth(app)).toBe(1)
})

it('gợi ý 250 ms sau phím cuối: 5 truyện, 3 tác giả, rồi "Xem tất cả kết quả"', async () => {
  await open()
  await type('ki')
  await settle(200)
  await type('kiếm ')
  await settle(200)
  expect(urls()).toEqual([])
  await settle(50)
  await settle(100)
  expect(urls()).toEqual(['/stories?q=ki%E1%BA%BFm&pageSize=5', '/authors?q=ki%E1%BA%BFm'])
  expect(rows()).toEqual([
    'Kiếm Tâm Vấn Đạo, Lăng Vân', 'Kiếm Hiệp, Lăng Vân', 'Huyết Kiếm Ca, Lăng Vân', 'Kiếm Khách, Lăng Vân', 'Kiếm Lai, Lăng Vân',
    'Kiếm Sĩ, Tác giả', 'Kiếm Vũ, Tác giả', 'Lăng Kiếm, Tác giả', 'Xem tất cả kết quả',
  ])
})

it('dưới 2 ký tự: không hỏi, không gợi ý, kể cả khi vừa xóa bớt', async () => {
  await open()
  await type(' k ')
  await settle(500)
  expect(urls()).toEqual([])
  await type('ki')
  await suggested()
  expect(rows()).toHaveLength(9)
  await type('k')
  expect(rows()).toEqual([])
})

it('gợi ý của chữ cũ không hiện dưới chữ mới, dù đến trước hay đến sau', async () => {
  await open()
  await type('kiem')
  await suggested()
  expect(rows()).toHaveLength(9)
  const answers: Record<string, () => void> = {}
  on(STORIES, (req) => new Promise((resolve) => {
    const q = new URL(req.url).searchParams.get('q')!
    answers[q] = () => resolve(pageOf([story(1, { title: `Kết quả ${q}` })])(req))
  }))
  on(AUTHORS, () => json([]))
  await type('kiem t')
  expect(rows()).toEqual([])
  await suggested()
  await type('kiem ta')
  await suggested()
  await act(async () => answers['kiem t']())
  await settle(100)
  expect(rows()).toEqual([])
  await act(async () => answers['kiem ta']())
  await settle(100)
  expect(rows()).toEqual(['Kết quả kiem ta, Lăng Vân', 'Xem tất cả kết quả'])
})

it('một truyện hay tác giả sai schema: các mục còn lại vẫn hiện', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  await open()
  on(STORIES, () => json({ items: [{ id: 1 }, FOUND[0]], page: 1, pageSize: 5, total: 2, hasMore: false }))
  on(AUTHORS, () => json([{ id: 1 }, WRITERS[0]]))
  await type('kiem')
  await suggested()
  expect(rows()).toEqual(['Kiếm Tâm Vấn Đạo, Lăng Vân', 'Kiếm Sĩ, Tác giả', 'Xem tất cả kết quả'])
  warn.mockRestore()
})

describe('chọn', () => {
  it.each([
    ['một truyện', 'Kiếm Hiệp, Lăng Vân', '/truyen/truyen-2'],
    ['một tác giả', 'Kiếm Sĩ, Tác giả', '/kham-pha?author=Ki%E1%BA%BFm+S%C4%A9'],
    ['Xem tất cả', 'Xem tất cả kết quả', '/kham-pha?q=kiem+%26+tam'],
  ])('%s: mở đúng chỗ, quay lại thì về màn trước khi tìm', async (_, row, href) => {
    await open()
    await type(' kiem & tam')
    await suggested()
    await fireEvent.press(screen.getByRole('link', { name: row }))
    await settle(100)
    expect(app.getPathnameWithParams()).toBe(href)
    expect(depth(app)).toBe(1)
    await act(async () => router.back())
    expect(screen).toHavePathname('/')
  })

  it('phím tìm trên bàn phím: Khám phá với chữ đang gõ, không chờ gợi ý; chưa gõ gì thì không làm gì', async () => {
    await open()
    await type('  ')
    await fireEvent(field(), 'submitEditing')
    expect(screen).toHavePathname('/tim-kiem')
    await type(' kiem tam ')
    await fireEvent(field(), 'submitEditing')
    await settle(500)
    expect(app.getPathnameWithParams()).toBe('/kham-pha?q=kiem+tam')
    expect(depth(app)).toBe(1)
    expect(screen.getByLabelText('Tìm theo từ khóa').props.value).toBe('kiem tam')
    // The search screen is gone, and with it the question it was about to send.
    expect(count(AUTHORS)).toBe(0)
  })
})

describe('đóng', () => {
  it('nút đóng về màn trước', async () => {
    await open()
    await type('kiem')
    await fireEvent.press(screen.getByRole('button', { name: 'Đóng tìm kiếm' }))
    await settle(500)
    expect(screen).toHavePathname('/')
    expect(depth(app)).toBe(0)
    expect(urls()).toEqual([])
  })

  it('mở thẳng từ ngoài: nút đóng về trang chủ', async () => {
    await stored('minhan')
    app = await renderRouter('./app', { initialUrl: '/tim-kiem' })
    await settle(100)
    await fireEvent.press(screen.getByRole('button', { name: 'Đóng tìm kiếm' }))
    await settle(100)
    expect(screen).toHavePathname('/')
  })
})
