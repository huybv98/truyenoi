import { AN, count, json, on, requests } from '../server'
import { atTop, inView, readTo, rest, rowsLeft, swipe, toEnd, VIEW } from './phone'
import { fireEvent, screen } from '@testing-library/react-native'
import { CBG, DEFAULT_COMIC_SETTINGS } from '@truyenoi/api/reader-settings'
import { StyleSheet } from 'react-native'
import { leaveApp, settle } from '../lists'
import { open, PAGE, press, STORY } from '../story/screen'
import { at, GET, publish, reads, refused, TOTAL } from './screen'
import { ahead, comic, fails, HIGH, mounted, pages, PAGES, places, scroll, serveComic, SETTINGS, top } from './comic-screen'
import { layPager, pageOn, tapAt } from './fingers'
import { go, tools } from './text-screen'

const LATEST = 'Bạn đã đọc tới chương mới nhất'
const page = (n: number, i: number) => `Chương ${n}, trang ${i}`
const pagesInView = () => inView().filter((words) => /^Chương \d+, trang/.test(words))
/** Opens the settings, picks `choices`, and closes them. */
const set = async (...choices: string[]) => {
  await press('Cài đặt đọc')
  for (const choice of choices) await press(choice)
  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
  await rest(500)
}

beforeEach(() => { jest.useFakeTimers() })
afterEach(() => jest.useRealTimers())

describe('chỗ đọc khi cuộn', () => {
  it('Đọc tiếp mở đúng chỗ, không gửi chỗ khác trên đường tới; không có ?tiep thì mở từ đầu', async () => {
    serveComic({ viewer: { readChapter: 3, readOffset: 0.45 } })
    const app = await scroll(3, '?tiep=1')
    expect(top()).toEqual([page(3, 5), 0.5])
    await settle(3000)
    expect(top()).toEqual([page(3, 5), 0.5])
    expect(places()).toEqual([[3, { offset: 0.45 }]])
    await app.unmount()

    await scroll(3)
    expect(atTop()).toMatchObject({ words: page(3, 1), y: 0 })
  })

  it('máy chủ chỉ có số trang: mở ở đầu trang đó', async () => {
    serveComic({ viewer: { readChapter: 3, readPage: 7 } })
    await scroll(3, '?tiep=1')
    expect(top()).toEqual([page(3, 7), 0])
    expect(places()).toEqual([[3, { offset: 0.6 }]])
  })

  it('không hỏi được chỗ đã lưu: mở ở đầu và không ghi đè tới khi người đọc cuộn', async () => {
    serveComic({ viewer: { readChapter: 3, readOffset: 0.45 } })
    await open()
    on(STORY, refused(400))
    await go(at(3, '?tiep=1'))
    await rest(8000)
    expect(atTop()).toMatchObject({ words: page(3, 1), y: 0 })
    expect(places()).toEqual([])
    await swipe(2 * HIGH)
    await settle(2000)
    expect(places().at(-1)).toEqual([3, { offset: 0.2 }])
  })

  it('gửi phần chiều cao đã qua của chương ở mép trên, cũng khi có khoảng cách trang', async () => {
    serveComic({}, { gap: true })
    await scroll(1)
    await swipe(5 * (HIGH + 8))
    await settle(2000)
    expect(places().at(-1)).toEqual([1, { offset: 0.5 }])
    await readTo(page(2, 3))
    await settle(2000)
    const [n, place] = places().at(-1)!
    expect(n).toBe(2)
    expect(place).toEqual({ offset: expect.closeTo(0.2, 1) })
    expect(screen.getByText('Chương 2: Tên 2', { includeHiddenElements: true })).toBeOnTheScreen()
  })

  it('chương cuối ngắn hơn một màn: kéo tới cuối thì chương cuối là chương đã đọc', async () => {
    serveComic({ chapterCount: 2 })
    publish(comic(1), comic(2, { nextN: null, pages: comic(2).pages.slice(0, 1) }))
    await scroll(1)
    await toEnd()
    await settle(2000)
    expect(screen.getByText(LATEST)).toBeOnTheScreen()
    expect(places().at(-1)).toEqual([2, { offset: 1 }])
  })

  it('đổi cuộn/lật giữ nguyên trang đang xem', async () => {
    serveComic()
    await scroll(1)
    await readTo(page(2, 4))
    await swipe(100)
    const [, frac] = top()
    await tools(/^Mục lục$/)
    await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
    await settle(300)
    const asked = reads()
    await set('Lật trang')
    await layPager()
    expect(pageOn()).toBe(page(2, 4))
    await settle(2000)
    expect(places().at(-1)).toEqual([2, { page: 4 }])
    // Back without turning a page: not even the edge of the screen has moved.
    await set('Cuộn dọc')
    expect(top()).toEqual([page(2, 4), frac])
    await set('Lật trang')
    await layPager()
    await tapAt(350)
    await set('Cuộn dọc')
    expect(top()).toEqual([page(2, 5), 0])
    await settle(2000)
    expect(places().at(-1)).toEqual([2, { offset: 0.4 }])
    expect(reads()).toEqual(asked)
  })

  it.each([['từ đầu', '', 1], ['Đọc tiếp', '?tiep=1', 5]])('kiểu đọc của tài khoản đổi khi danh sách chưa mở xong (%s): chỗ đọc vẫn được gửi', async (_, query, i) => {
    serveComic({ viewer: { readChapter: 3, readOffset: 0.45 } })
    await open(at(3, query))
    expect(places()).toEqual([])
    on('GET /api/v1/me', () => json({ ...AN, readerSettings: { updatedAt: '2026-12-02T00:00:00.000Z', comic: { ...DEFAULT_COMIC_SETTINGS, mode: 'page' } } }))
    await leaveApp(1000)
    await layPager()
    await settle(2000)
    expect(pageOn()).toBe(page(3, i))
    expect(places()).toEqual([[3, { page: i }]])
  })

  it('kiểu đọc của tài khoản đổi khi máy chủ không nói được chỗ đã lưu: không ghi đè tới khi lật', async () => {
    serveComic({ viewer: { readChapter: 3, readOffset: 0.45 } })
    await open()
    on(STORY, refused(400))
    await go(at(3, '?tiep=1'))
    await rest(3000)
    on('GET /api/v1/me', () => json({ ...AN, readerSettings: { updatedAt: '2026-12-02T00:00:00.000Z', comic: { ...DEFAULT_COMIC_SETTINGS, mode: 'page' } } }))
    await leaveApp(1000)
    await layPager()
    await settle(3000)
    expect(places()).toEqual([])
    await tapAt(350)
    await settle(2000)
    expect(places()).toEqual([[3, { page: 2 }]])
  })

  it('đổi cuộn/lật ở trang cuối của chương cuối: danh sách không lên tới mép trên, trang vẫn giữ', async () => {
    serveComic({}, { mode: 'page' })
    // Less than a screen follows the top of the last page.
    publish(comic(TOTAL, { pages: comic(TOTAL).pages.map((one, i) => (i === PAGES - 1 ? { ...one, height: 200 } : one)) }))
    await pages(TOTAL)
    for (let turns = 1; turns < PAGES; turns++) await tapAt(350)
    await tapAt(195)
    await set('Cuộn dọc')
    expect(pagesInView()).toContain(page(TOTAL, PAGES))
    await settle(3000)
    expect(places().at(-1)).toEqual([TOTAL, { page: PAGES }])
    await set('Lật trang')
    await layPager()
    expect(pageOn()).toBe(page(TOTAL, PAGES))
  })
})

describe('tải trước khi cuộn', () => {
  it('Tiết kiệm: không tải trước chương sau; Tự động: tải chương sau từ hai trang cuối, và 3 ảnh đầu', async () => {
    serveComic({}, { quality: 'save' })
    const app = await scroll(1)
    // The top of the second to last page is just under 800 below the screen.
    const near = (PAGES - 2) * HIGH - VIEW - 790
    await swipe(near)
    expect(reads()).toEqual([1])
    await swipe(HIGH)
    expect(reads()).toEqual([1])
    expect(ahead()).toEqual([])
    await app.unmount()

    requests.length = 0
    serveComic()
    await scroll(1)
    await swipe(near - 20)
    expect(reads()).toEqual([1])
    await swipe(20)
    expect(reads()).toEqual([1, 2])
    expect(ahead()).toEqual([1, 2, 3].map((i) => `https://anh.test/2-${i}.webp`))
    // The list goes on with the chapter that is there already.
    await readTo(page(2, 1))
    expect(reads()).toEqual([1, 2])
  })

  it('chương 100 trang dài: chỉ vài ảnh được giữ', async () => {
    serveComic({ viewer: { readChapter: 1, readPage: 60 } })
    publish(comic(1, { pages: Array.from({ length: 100 }, (_, i) => ({ url: `https://anh.test/1-${i + 1}.webp`, width: 800, height: 2400 })) }))
    await scroll(1, '?tiep=1')
    expect(top()).toEqual([page(1, 60), 0])
    expect(mounted().length).toBeLessThan(8)
    await swipe(10 * 1170)
    expect(top()[0]).toBe(page(1, 70))
    expect(mounted().length).toBeLessThan(8)
  })
})

it('trang cao 12.000 và trang thiếu kích thước vẫn có chỗ của nó, trước khi có ảnh', async () => {
  serveComic()
  publish(comic(1, { pages: [{ url: 'a', width: 800, height: 12_000 }, { url: 'b', width: 0, height: 0 }, { url: 'c', width: 800, height: 1200 }] }))
  await scroll(1)
  await swipe(5850)
  expect(top()).toEqual([page(1, 2), 0])
  await swipe(HIGH)
  expect(top()).toEqual([page(1, 3), 0])
  // All of a picture whose size nobody knows can be seen.
  expect(screen.getByLabelText(page(1, 2)).props.contentFit).toBe('contain')
})

it('ảnh lỗi: đúng trang đó có Thử lại và giữ chiều cao, các trang khác không đổi', async () => {
  serveComic()
  await scroll(1)
  await swipe(HIGH + 117)
  expect(inView()).toEqual([page(1, 2), page(1, 3)])
  await fails(page(1, 2))
  await rest(500)
  // The page is as high as before, so nothing has moved.
  expect(top()).toEqual(['Thử lại', 0.2])
  expect(inView()).toEqual(['Thử lại', page(1, 3)])
  await press(/^Thử lại/)
  expect(top()).toEqual([page(1, 2), 0.2])
  expect(screen.queryByRole('button', { name: /^Thử lại/ })).toBeNull()
  // Its row is given to other pages while the list moves: they are not broken.
  await fails(page(1, 2))
  await swipe(4 * HIGH)
  expect(screen.queryByRole('button', { name: /^Thử lại/ })).toBeNull()
  expect(reads()).toEqual([1])
})

it('cài đặt: chỉ những mục có nghĩa với kiểu đọc, gửi vào tài khoản; màu nền cho trang và công cụ', async () => {
  serveComic()
  await scroll(1)
  await tools('Cài đặt đọc')
  const rows = ['Kiểu đọc', 'Hướng đọc', 'Khoảng cách', 'Chất lượng', 'Khung ảnh', 'Màu nền']
  const shown = () => rows.filter((row) => screen.queryAllByText(row).length > 0)
  expect(shown()).toEqual(['Kiểu đọc', 'Khoảng cách', 'Chất lượng', 'Màu nền'])
  await press('Trắng')
  await press('Cách nhỏ')
  await press('Lật trang')
  await rest(300)
  expect(shown()).toEqual(['Kiểu đọc', 'Hướng đọc', 'Chất lượng', 'Màu nền'])
  await layPager()
  expect(StyleSheet.flatten(screen.getByTestId('reader-page', { includeHiddenElements: true }).props.style).backgroundColor).toBe(CBG.white.bg)
  await rest(1000)
  expect(count(SETTINGS)).toBe(1)
  expect(requests.find(({ route }) => route === SETTINGS)?.body).toMatchObject({ comic: { mode: 'page', gap: true, bg: 'white', width: 'md' } })
})

it('khoảng cách trang đổi: trang ở mép trên đứng yên', async () => {
  serveComic({ viewer: { readChapter: 3, readOffset: 0.65 } })
  await scroll(3, '?tiep=1')
  expect(top()).toEqual([page(3, 7), 0.5])
  await tools(/^Cài đặt đọc$/)
  await press('Cách nhỏ')
  await rest(500)
  expect(top()).toEqual([page(3, 7), 0.5])
})

it('Quay lại rời trình đọc; công cụ báo lỗi và bình luận theo chương đang xem', async () => {
  serveComic()
  on(`${STORY}/chapters/2/report`.replace('GET', 'POST'), () => json({}, 201))
  await open()
  await go(at(1))
  await readTo(page(2, 1))
  await tools('Báo lỗi')
  expect(screen.getByText('Chương 2 gặp lỗi gì?')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
  await settle(300)
  await press('Quay lại')
  await settle(300)
  expect(screen).toHavePathname(PAGE)
})

it('429 khi nối chương: câu báo ở cuối, chương đã có vẫn đọc được', async () => {
  serveComic()
  on(GET(2), refused(429))
  await scroll(1)
  await toEnd()
  expect(rowsLeft()).toBeLessThan(0)
  expect(screen.getByText('Bạn đọc quá nhanh, thử lại sau ít phút')).toBeOnTheScreen()
  expect(reads()).toEqual([1, 2])
})
