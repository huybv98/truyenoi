import { hold, json, on, requests } from '../server'
import { rest } from './phone'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { settle } from '../lists'
import { button, open, PAGE, press as pressButton, STORY } from '../story/screen'
import { at, GET, publish, reads, refused, TOTAL } from './screen'
import { ahead, comic, fails, mounted, pages, PAGES, places, serveComic } from './comic-screen'
import { drag, ended, layPager, lift, move, pageOn, pinch, press, taken, tapAt, twiceAt, zoomOf } from './fingers'
import { back, go } from './text-screen'

const LEFT = 40, MIDDLE = 195, RIGHT = 350
const LATEST = 'Bạn đã đọc tới chương mới nhất'
const page = (n: number, i: number) => `Chương ${n}, trang ${i}`
const toolsShown = () => screen.queryByRole('button', { name: 'Mục lục' }) !== null
const slider = () => screen.getByLabelText('Chọn trang', { includeHiddenElements: true })
const slideTo = async (to: number) => { await fireEvent(slider(), 'rNCSliderValueChange', { nativeEvent: { value: to } }); await settle(300) }

beforeEach(() => { jest.useFakeTimers() })
afterEach(() => jest.useRealTimers())

describe('lật trang', () => {
  it('lật trang: chạm trái/phải theo chiều đọc, chạm giữa mở công cụ, phải→trái đảo chiều', async () => {
    serveComic({}, { mode: 'page' })
    const app = await pages(1)
    expect(pageOn()).toBe(page(1, 1))
    await tapAt(RIGHT)
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(1, 3))
    await tapAt(LEFT)
    expect(pageOn()).toBe(page(1, 2))
    expect(toolsShown()).toBe(false)
    await tapAt(MIDDLE)
    expect(toolsShown()).toBe(true)
    expect(screen.getByText(`Trang 2 / ${PAGES} · Chương 1/${TOTAL}`)).toBeOnTheScreen()
    await tapAt(MIDDLE)
    expect(toolsShown()).toBe(false)
    // Fingers that move left bring in the page on the right.
    await drag(-60)
    expect(pageOn()).toBe(page(1, 3))
    await drag(60)
    expect(pageOn()).toBe(page(1, 2))
    await slideTo(7)
    expect(pageOn()).toBe(page(1, 7))
    expect(slider().props.inverted).toBe(false)
    await app.unmount()

    serveComic({}, { mode: 'page', direction: 'rtl' })
    await pages(1)
    await tapAt(LEFT)
    expect(pageOn()).toBe(page(1, 2))
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(1, 1))
    await drag(60)
    expect(pageOn()).toBe(page(1, 2))
    await drag(-60)
    expect(pageOn()).toBe(page(1, 1))
    await tapAt(MIDDLE)
    expect(toolsShown()).toBe(true)
    expect(slider().props.inverted).toBe(true)
    await slideTo(4)
    expect(pageOn()).toBe(page(1, 4))
  })

  it('kéo ngắn, kéo dọc, và lần chạm bị máy lấy mất đều không lật', async () => {
    serveComic({}, { mode: 'page' })
    await pages(1)
    await drag(-49)
    await drag(-60, 61)
    await drag(-60, -200)
    await press(1, 5)
    await move(1, 200)
    await taken()
    await settle(300)
    expect(pageOn()).toBe(page(1, 1))
    expect(toolsShown()).toBe(false)
    // The gesture let go each time, and the next one counts.
    expect(ended).toHaveLength(3)
    await drag(-50)
    expect(pageOn()).toBe(page(1, 2))
  })

  it('trang cuối sang chương sau; trang đầu lùi về trang cuối chương trước; chương 1 trang 1 đứng yên', async () => {
    serveComic({}, { mode: 'page' })
    await open()
    await go(at(2))
    await layPager()
    await slideTo(PAGES)
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(3, 1))
    // The chapter before is in the chain.
    await tapAt(LEFT)
    expect(pageOn()).toBe(page(2, PAGES))
    await slideTo(1)
    // This one is not.
    await tapAt(LEFT)
    await settle(300)
    await layPager()
    expect(pageOn()).toBe(page(1, PAGES))
    await slideTo(1)
    await tapAt(LEFT)
    await drag(100)
    expect(pageOn()).toBe(page(1, 1))
    // Forth and back again: all of them were read a moment ago, so none is asked for twice.
    await slideTo(PAGES)
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(2, 1))
    await tapAt(LEFT)
    expect(pageOn()).toBe(page(1, PAGES))
    expect(reads().sort()).toEqual([1, 2, 3])
    // Turning into another chapter is not a step of its own.
    await back()
    expect(screen).toHavePathname(PAGE)
  })

  it('sang chương trước rồi chọn chính chương đó trong mục lục thì về trang đầu', async () => {
    serveComic({}, { mode: 'page', quality: 'save' })
    await pages(3)
    await tapAt(LEFT)
    await settle(300)
    await layPager()
    expect(pageOn()).toBe(page(2, PAGES))
    await tapAt(MIDDLE)
    await pressButton('Mục lục')
    await settle(500)
    await pressButton(/^Chương 2:/)
    await settle(500)
    await layPager()
    expect(pageOn()).toBe(page(2, 1))
  })

  it('hết chương mới nhất: báo như web, không gọi thêm chương nào', async () => {
    serveComic({}, { mode: 'page' })
    await pages(TOTAL)
    await slideTo(PAGES)
    expect(screen.queryByText(LATEST)).toBeNull()
    await tapAt(RIGHT)
    expect(screen.getByText(LATEST)).toBeOnTheScreen()
    expect(pageOn()).toBe(page(TOTAL, PAGES))
    expect(reads()).toEqual([TOTAL])
    await tapAt(LEFT)
    expect(screen.queryByText(LATEST)).toBeNull()
  })

  it('chương sau chưa tới: chờ rồi tự sang; không tải được thì báo và thử lại được', async () => {
    serveComic({}, { mode: 'page', quality: 'save' })
    await pages(1)
    on(GET(2), refused(500))
    await slideTo(PAGES)
    expect(reads()).toEqual([1])
    await tapAt(RIGHT)
    // In large system text it is wider than the screen: it wraps, so that "Thử lại" beside it stays in sight.
    expect(screen.getByText('Không tải được chương tiếp theo.')).toHaveStyle({ flexShrink: 1 })
    expect(pageOn()).toBe(page(1, PAGES))
    const answer = hold(GET(2))
    await pressButton('Thử lại')
    expect(screen.getByText('Đang tải chương tiếp theo…')).toBeOnTheScreen()
    expect(reads()).toEqual([1, 2, 2])
    answer(json(comic(2)))
    await settle(300)
    expect(pageOn()).toBe(page(2, 1))
  })

  it.each([['chụm hai ngón', () => pinch(100, 200)], ['chạm đúp', () => twiceAt(MIDDLE)]])('đang chờ chương sau mà %s để xem kỹ: chương sau tới thì trang đứng yên', async (_, zoomIn) => {
    serveComic({}, { mode: 'page', quality: 'save' })
    await pages(1)
    const answer = hold(GET(2))
    await slideTo(PAGES)
    await tapAt(RIGHT)
    await zoomIn()
    answer(json(comic(2)))
    await settle(1000)
    expect(pageOn()).toBe(page(1, PAGES))
    expect(zoomOf().s).toBe(2)
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(2, 1))
    expect(reads()).toEqual([1, 2])
  })

  it('đang chờ chương sau mà lật ngược lại thì ở lại chương này', async () => {
    serveComic({}, { mode: 'page', quality: 'save' })
    await pages(1)
    const answer = hold(GET(2))
    await slideTo(PAGES)
    await tapAt(RIGHT)
    await tapAt(LEFT)
    answer(json(comic(2)))
    await settle(1000)
    expect(pageOn()).toBe(page(1, PAGES - 1))
  })
})

describe('phóng to', () => {
  it('zoom: chạm đúp 2 lần, kéo trong biên, đổi trang về 1 lần; đang zoom thì vuốt không đổi trang', async () => {
    serveComic({}, { mode: 'page' })
    await pages(1)
    await tapAt(RIGHT)
    await twiceAt(MIDDLE)
    expect(zoomOf()).toEqual({ s: 2, x: -195, y: -400 })
    expect(toolsShown()).toBe(false)
    // Far beyond the border: the page still covers the screen.
    await drag(-300)
    expect(zoomOf()).toEqual({ s: 2, x: -390, y: -400 })
    await drag(390, 800)
    expect(zoomOf()).toEqual({ s: 2, x: 0, y: 0 })
    await drag(-100, -30)
    expect(zoomOf()).toEqual({ s: 2, x: -100, y: -30 })
    expect(pageOn()).toBe(page(1, 2))
    await twiceAt(MIDDLE)
    expect(zoomOf()).toEqual({ s: 1, x: 0, y: 0 })

    await twiceAt(RIGHT)
    expect(zoomOf().s).toBe(2)
    await slideTo(3)
    expect(zoomOf()).toEqual({ s: 1, x: 0, y: 0 })
    // Not only out of sight: the page that was left is as large as the others when it comes back.
    await twiceAt(MIDDLE)
    await slideTo(2)
    expect(zoomOf()).toEqual({ s: 1, x: 0, y: 0 })
    await slideTo(3)
    expect(zoomOf()).toEqual({ s: 1, x: 0, y: 0 })
  })

  it('chụm hai ngón: phóng 1–4 lần, không bao giờ lật trang hay mở công cụ', async () => {
    serveComic({}, { mode: 'page' })
    await pages(1)
    await pinch(100, 250)
    expect(zoomOf().s).toBeCloseTo(2.5)
    await pinch(20, 380)
    expect(zoomOf().s).toBe(4)
    await pinch(300, 20)
    expect(zoomOf()).toEqual({ s: 1, x: 0, y: 0 })
    // Two fingers that hardly move, or that both go left.
    await pinch(300, 300)
    await press(1, 300)
    await press(2, 350)
    await move(1, 100)
    await move(2, 150)
    await lift(2)
    await move(1, 20)
    await lift(1)
    await settle(300)
    expect(pageOn()).toBe(page(1, 1))
    expect(toolsShown()).toBe(false)
    // One finger stays after a pinch: it moves the page.
    await press(1, 100)
    await press(2, 200)
    await move(2, 300)
    await lift(2)
    const { x } = zoomOf()
    await move(1, 90)
    expect(zoomOf()).toMatchObject({ s: 2, x: x - 10 })
    await lift(1)
    await settle(300)
    expect(pageOn()).toBe(page(1, 1))
  })

  it('chạm một lần rồi chụm hoặc kéo ngay: lần chạm trước không lật trang đang phóng', async () => {
    serveComic({}, { mode: 'page' })
    await pages(1)
    await press(1, RIGHT)
    await lift(1)
    await settle(100)
    await press(1, 100)
    await press(2, 200)
    await move(2, 300)
    await settle(500)
    expect(pageOn()).toBe(page(1, 1))
    await lift(1)
    await lift(2)
    expect(zoomOf().s).toBe(2)

    await press(1, RIGHT)
    await lift(1)
    await settle(100)
    await press(1, 100)
    await move(1, 160)
    await settle(500)
    expect(pageOn()).toBe(page(1, 1))
    await lift(1)
    // The zoom does not take the tap away: the outer thirds still turn.
    await tapAt(RIGHT)
    expect(pageOn()).toBe(page(1, 2))
  })
})

describe('tải trước', () => {
  it('Tiết kiệm: không tải trước chương sau; Tự động: tải trước 2 trang và 3 trang đầu chương sau', async () => {
    serveComic({}, { mode: 'page', quality: 'save' })
    const app = await pages(1)
    await slideTo(PAGES)
    expect(mounted()).toEqual([page(1, PAGES)])
    await settle(2000)
    expect(reads()).toEqual([1])
    expect(ahead()).toEqual([])
    await app.unmount()

    requests.length = 0
    serveComic({}, { mode: 'page' })
    await pages(1)
    expect(mounted()).toEqual([page(1, 1), page(1, 2), page(1, 3)])
    // Two pages before the last one nothing is asked for, one page later the next chapter is, once.
    await slideTo(PAGES - 2)
    expect(reads()).toEqual([1])
    await tapAt(RIGHT)
    expect(reads()).toEqual([1, 2])
    expect(ahead()).toEqual([1, 2, 3].map((i) => `https://anh.test/2-${i}.webp`))
    for (let turns = 0; turns < 3; turns++) await tapAt(RIGHT)
    expect(pageOn()).toBe(page(2, 2))
    expect(reads()).toEqual([1, 2])
  })

  it('tải trước hỏng thì không tự gọi lại, chỉ khi người đọc lật sang', async () => {
    serveComic({}, { mode: 'page' })
    on(GET(2), refused(500))
    await pages(1)
    await slideTo(PAGES - 1)
    expect(reads()).toEqual([1, 2])
    await tapAt(LEFT)
    await tapAt(RIGHT)
    await tapAt(RIGHT)
    await settle(5000)
    expect(reads()).toEqual([1, 2])
    publish(comic(2))
    await tapAt(RIGHT)
    expect(reads()).toEqual([1, 2, 2])
    expect(pageOn()).toBe(page(2, 1))
  })
})

describe('chỗ đọc', () => {
  it('gửi số trang, đúng chương đang xem, tối đa một lần mỗi 2 giây; rời màn thì gửi nốt', async () => {
    serveComic({}, { mode: 'page' })
    await open()
    await go(at(1))
    await layPager()
    await settle(2000)
    expect(places()).toEqual([[1, { page: 1 }]])
    await tapAt(RIGHT)
    await settle(2000)
    expect(places().at(-1)).toEqual([1, { page: 2 }])
    await slideTo(PAGES)
    await settle(2000)
    expect(places().at(-1)).toEqual([1, { page: PAGES }])
    await tapAt(RIGHT)
    await settle(2000)
    expect(places().at(-1)).toEqual([2, { page: 1 }])
    await tapAt(RIGHT)
    await settle(2000)
    expect(places().at(-1)).toEqual([2, { page: 2 }])
    const before = places().length
    await tapAt(RIGHT)
    await back()
    expect(places().slice(before)).toEqual([[2, { page: 3 }]])
    // The next chapter was loaded ahead, but nobody was there.
    expect(places().some(([n]) => n === 3)).toBe(false)
  })

  it('Đọc tiếp: mở đúng trang đã lưu; máy chủ chỉ có chỗ cuộn thì đổi ra trang ở mép trên', async () => {
    serveComic({ viewer: { readChapter: 3, readPage: 6 } }, { mode: 'page' })
    const app = await pages(3, '?tiep=1')
    expect(pageOn()).toBe(page(3, 6))
    await settle(2000)
    expect(places()).toEqual([[3, { page: 6 }]])
    await app.unmount()

    requests.length = 0
    // Half of page 5 is above the edge.
    serveComic({ viewer: { readChapter: 3, readOffset: 0.45 } }, { mode: 'page' })
    const other = await pages(3, '?tiep=1')
    expect(pageOn()).toBe(page(3, 5))
    await other.unmount()

    // A page that the chapter does not have any more.
    serveComic({ viewer: { readChapter: 3, readPage: 40 } }, { mode: 'page' })
    await pages(3, '?tiep=1')
    expect(pageOn()).toBe(page(3, PAGES))
  })

  it('máy chủ không nói được chỗ đã lưu: mở trang 1, không ghi đè tới khi lật', async () => {
    serveComic({ viewer: { readChapter: 3, readPage: 6 } }, { mode: 'page' })
    await open()
    on(STORY, refused(400))
    await go(at(3, '?tiep=1'))
    await rest(3000)
    await layPager()
    expect(pageOn()).toBe(page(3, 1))
    await tapAt(MIDDLE)
    await settle(5000)
    expect(places()).toEqual([])
    await tapAt(RIGHT)
    await settle(2000)
    expect(places()).toEqual([[3, { page: 2 }]])
  })

  it('đăng xuất: trang còn chờ gửi không vào tài khoản của ai', async () => {
    serveComic({}, { mode: 'page' })
    await pages(1)
    await settle(2000)
    await tapAt(RIGHT)
    await tapAt(RIGHT)
    const before = places().length
    await act(async () => { await signOut() })
    await settle(5000)
    expect(places()).toHaveLength(before)
  })
})

it('ảnh lỗi: đúng trang đó có Thử lại, các trang khác không đổi', async () => {
  serveComic({}, { mode: 'page' })
  await pages(1)
  await fails(page(1, 2))
  expect(pageOn()).toBe(page(1, 1))
  expect(screen.queryByRole('button', { name: /^Thử lại/ })).toBeNull()
  await tapAt(RIGHT)
  expect(button(/^Thử lại/)).toBeOnTheScreen()
  expect(mounted()).toEqual([page(1, 3), page(1, 4)])
  await pressButton(/^Thử lại/)
  expect(mounted()).toEqual([page(1, 2), page(1, 3), page(1, 4)])
  expect(screen.queryByRole('button', { name: /^Thử lại/ })).toBeNull()
  // The button does not stand in the way of turning, and a tap on it did not turn the page.
  await settle(500)
  expect(pageOn()).toBe(page(1, 2))
  await fails(page(1, 2))
  await tapAt(RIGHT)
  expect(pageOn()).toBe(page(1, 3))
  // It is asked for again when the page is opened again.
  await tapAt(LEFT)
  expect(mounted()).toContain(page(1, 2))
  expect(reads()).toEqual([1])
})

it('trình đọc màn hình: có nút Trang trước, Trang sau, và nói trang mới', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
  serveComic({}, { mode: 'page', direction: 'rtl' })
  await pages(1)
  expect(say).not.toHaveBeenCalled()
  await pressButton('Trang sau')
  await pressButton('Trang sau')
  await pressButton('Trang trước')
  expect(pageOn()).toBe(page(1, 2))
  expect(say.mock.calls.flat()).toEqual([2, 3, 2].map((i) => `Trang ${i} / ${PAGES}`))
  jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false)
})

it('gợi ý chạm của chế độ lật trang hiện một lần, tách khỏi gợi ý của chế độ cuộn', async () => {
  const HINT = 'Chạm hai bên để lật trang, chạm giữa để mở menu'
  const hint = () => screen.queryByText(HINT, { includeHiddenElements: true })
  kv.remove('truyen-reader-hint-page')
  serveComic({}, { mode: 'page' })
  const app = await pages(1)
  expect(hint()).toBeOnTheScreen()
  await tapAt(RIGHT)
  expect(hint()).toBeOnTheScreen()
  await tapAt(MIDDLE)
  expect(hint()).toBeNull()
  await app.unmount()
  await pages(1)
  expect(hint()).toBeNull()
})
