import { AN, count, hold, json, on, requests, stored } from '../server'
import { atTop, inView, readTo, rest, rowsLeft, swipe, toEnd, VIEW } from './phone'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { READ_TOO_FAST } from '@truyenoi/api/reader'
import { RBG } from '@truyenoi/api/reader-settings'
import type { Comment, TextSettings } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { comment, LIST, listOf } from '../comments/screen'
import { depth } from '../depth'
import { appState, layOut, leaveApp, settle } from '../lists'
import { button, chapter, CHAPTERS, link, open, PAGE, press, serve, STORY, type Own } from '../story/screen'
import { modalOf } from '../ui/wrapper'
import { at, GET, progress, PROGRESS, publish, reads, refused, saved, text, TOTAL } from './screen'

// How many ask the phone to stay awake.
let mockAwake = 0
jest.mock('expo-keep-awake', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return { useKeepAwake: () => useEffect(() => { mockAwake++; return () => { mockAwake-- } }, []) }
})

const HINT = 'Chạm 2 lần để mở menu'
const FAILED = 'Không tải được chương tiếp theo.'
const LATEST = 'Bạn đã đọc tới chương mới nhất'
/** About ten screens. */
const LONG = Array.from({ length: 60 }, (_, i) => `Đoạn ${i + 1}. ${'chữ '.repeat(60)}`)
const long = (n: number) => text(n, { paragraphs: LONG.map((p) => `${p}của ${n}`) })

/** The story with its chapters 1 to TOTAL, each of them long, and no comments. */
function serveReader(own: Own = {}, comments: Comment[] = []): void {
  serve({ chapterCount: TOTAL, ...own }, { chapters: Array.from({ length: TOTAL }, (_, i) => chapter(i + 1)) })
  publish(...Array.from({ length: TOTAL }, (_, i) => long(i + 1)))
  on(PROGRESS, saved)
  on(LIST, listOf(comments))
}
/** Opens the reader and lets its list find its place. */
async function read(url: string) {
  const app = await open(url)
  await rest(1000)
  return app
}
const go = async (url: string) => { await act(async () => router.push(url as '/toi')); await rest(1000) }
const back = async () => { await act(async () => router.back()); await rest(500) }

const page = () => screen.getByTestId('reader-page')
const tap = () => fireEvent.press(page())
const twice = async () => { await tap(); await tap(); await settle(300) }
const tools = async (name: string | RegExp) => { await twice(); await press(name) }
const sizeOf = (words: RegExp) => (StyleSheet.flatten(screen.getAllByText(words, { includeHiddenElements: true })[0].props.style) as { fontSize: number }).fontSize

beforeEach(() => {
  jest.useFakeTimers()
  kv.set('truyen-reader-hint', '1')
})
afterEach(() => jest.useRealTimers())

describe('chỗ mở', () => {
  it('?tiep=1 mở đúng chỗ khi chỗ lưu thuộc chương này; không có ?tiep thì mở từ đầu', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5 } })
    const app = await read(at(3, '?tiep=1'))
    // Half of 60 equal paragraphs.
    expect(atTop().words).toMatch(/^Đoạn 31\. /)
    expect(atTop().frac).toBeCloseTo(0, 1)
    expect(progress()).toEqual([[3, 0.5]])
    await app.unmount()

    requests.length = 0
    await read(at(3))
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
  })

  it('chỗ lưu thuộc chương khác thì mở từ đầu', async () => {
    serveReader({ viewer: { readChapter: 5, readOffset: 0.5 } })
    await read(at(3, '?tiep=1'))
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
    expect(reads()).toEqual([3])
  })

  it.each([
    ['một đoạn 30.000 chữ', ['x'.repeat(30_000)], 0.63, 'x', 0.63],
    ['nhiều đoạn rỗng', Array.from({ length: 400 }, (_, i) => (i % 3 ? '' : `Đoạn ${i}. ${'chữ '.repeat(i % 50)}`)), 0.63, undefined, undefined],
    ['5.000 đoạn ngắn', Array.from({ length: 5000 }, (_, i) => `Câu ${String(i).padStart(4, '0')}.`), 0.63, 'Câu 3150.', 0],
    ['đoạn đầu và cuối rất dài', ['a'.repeat(9000), ...LONG, 'z'.repeat(9000)], 0.9, 'z', undefined],
  ])('tới đúng chỗ khi chương có %s, và chữ không nhảy sau đó', async (_, paragraphs, offset, words, frac) => {
    serveReader({ viewer: { readChapter: 3, readOffset: offset } })
    publish(text(3, { paragraphs }))
    await read(at(3, '?tiep=1'))
    const place = atTop()
    if (words) expect(place.words.startsWith(words)).toBe(true)
    if (frac !== undefined) expect(place.frac).toBeCloseTo(frac, 1)
    // What it sends is where it was: the way there was not taken for reading.
    expect(progress()).toEqual([[3, offset]])
    await settle(3000)
    expect(atTop()).toEqual(place)
    // Rows above get their real height on the way up; the words under the finger stay under it.
    const above = inView()[0]
    await swipe(-VIEW)
    await swipe(VIEW)
    expect(inView()).toContain(above)
  })

  it('chỗ lưu ở cuối chương cuối: thấy cuối chương, không gửi chỗ khác', async () => {
    serveReader({ viewer: { readChapter: TOTAL, readOffset: 1 } })
    await read(at(TOTAL, '?tiep=1'))
    // Less than a screen follows, so the end cannot come to the top edge.
    expect(rowsLeft()).toBeLessThan(0)
    expect(screen.getByText(LATEST)).toBeOnTheScreen()
    expect(StyleSheet.flatten(screen.getByTestId('reader-list').parent?.props.style)).not.toHaveProperty('opacity')
    await settle(5000)
    expect(progress()).toEqual([])
    await swipe(-2 * VIEW)
    await settle(2000)
    expect(progress().at(-1)?.[1]).toBeLessThan(1)
  })

  it('hỏi máy chủ chỗ mới nhất khi trang truyện trong app đã cũ', async () => {
    serveReader({ viewer: { readChapter: 2, readOffset: 0.1 } })
    await open()
    // Read on the web since.
    serveReader({ viewer: { readChapter: 3, readOffset: 0.75 } })
    await go(at(3, '?tiep=1'))
    expect(atTop().words).toMatch(/^Đoạn 46\. /)
    expect(count(STORY)).toBe(2)
  })

  it.each([
    ['hỏi không được', () => on(STORY, refused(400))],
    ['máy chủ chậm', () => void hold(STORY)],
  ])('%s: vẫn mở chương, ở đầu, và không ghi đè chỗ đã lưu', async (_, breakStory) => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5 } })
    await open()
    breakStory()
    await go(at(3, '?tiep=1'))
    await settle(3000)
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
    await settle(5000)
    expect(progress()).toEqual([])
    // From here on it is a place of this person's own.
    await swipe(3 * VIEW)
    await settle(2000)
    expect(progress().at(-1)?.[0]).toBe(3)
    expect(progress().at(-1)?.[1]).toBeGreaterThan(0)
  })

  it('không gửi tiến độ trước khi về tới chỗ đã lưu, kể cả khi rời màn giữa chừng', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5 } })
    const answer = hold(GET(3))
    await open()
    await act(async () => router.push(at(3, '?tiep=1') as '/toi'))
    await settle(100)
    answer(json(long(3)))
    await settle(32)
    expect(screen.getByTestId('reader-list')).toBeOnTheScreen()
    await appState('background')
    await back()
    await settle(3000)
    expect(progress()).toEqual([])
  })
})

describe('đọc', () => {
  it('cuộn gần cuối nối chương sau; chương lỗi có Thử lại; 404 thì dừng nối và báo hết chương', async () => {
    serveReader()
    await read(at(1))
    expect(reads()).toEqual([1])
    await swipe(rowsLeft() - 700)
    expect(rowsLeft()).toBeGreaterThan(600)
    expect(reads()).toEqual([1])

    on(GET(2), refused(500))
    while (reads().length === 1) await swipe(100)
    expect(rowsLeft()).toBeGreaterThan(300)
    await swipe(1000)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(screen.getByText('Hết chương 1')).toBeOnTheScreen()
    // Not by itself.
    await swipe(-VIEW)
    await swipe(VIEW)
    await settle(60_000)
    expect(reads()).toEqual([1, 2])

    publish(long(2))
    await press('Thử lại')
    await settle(200)
    expect(reads()).toEqual([1, 2, 2])
    expect(screen.queryByText(FAILED)).toBeNull()
    await readTo(/^Chương 2: Tên 2$/)
    expect(reads()).toEqual([1, 2, 2])

    on(GET(3), refused(404))
    await toEnd()
    expect(screen.getByText(LATEST)).toBeOnTheScreen()
    expect(reads()).toEqual([1, 2, 2, 3])
  })

  it('chương nối vào không làm chữ đang đọc nhảy', async () => {
    serveReader()
    await read(at(1))
    const answer = hold(GET(2))
    while (reads().length === 1) await swipe(100)
    const before = atTop()
    answer(json(long(2)))
    await rest(500)
    expect(atTop()).toEqual(before)
  })

  it('chương ngắn hơn một màn: nối tới khi đầy, không nối cả truyện', async () => {
    serveReader()
    publish(...Array.from({ length: TOTAL }, (_, i) => text(i + 1, { paragraphs: ['Một câu.'] })))
    await read(at(1))
    expect(reads().length).toBeGreaterThan(1)
    expect(reads().length).toBeLessThan(TOTAL)
  })

  it('trở lại trước mặt, đổi cài đặt, mở trang bình luận rồi quay lại: không gọi lại GET chương', async () => {
    serveReader()
    await open()
    await go(at(1))
    while (reads().length === 1) await swipe(100)
    await leaveApp(10 * 60_000)
    await rest(1000)
    await tools('Chữ và màu')
    await press('Tăng cỡ chữ')
    await rest(1000)
    await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
    await press('Bình luận')
    expect(screen).toHavePathname(`${PAGE}/binh-luan`)
    await settle(10 * 60_000)
    await back()
    await rest(1000)
    expect(reads()).toEqual([1, 2])
    // Another visit is another read.
    await back()
    await go(at(1))
    expect(reads()).toEqual([1, 2, 1])
  })

  it('tiến độ: tối đa một PUT mỗi 2 giây, gửi nốt khi rời màn và khi xuống nền, đúng chương đang ở mép trên', async () => {
    serveReader()
    await open()
    await go(at(1))
    expect(progress()).toEqual([[1, 0]])
    const times: number[] = []
    on(PROGRESS, () => { times.push(Date.now()); return saved() })
    // Chapter 2 is loaded long before its first word is read.
    while (reads().length === 1) await swipe(100)
    await settle(2000)
    expect(progress().at(-1)).toEqual([1, expect.any(Number)])
    expect(progress().at(-1)?.[1]).toBeGreaterThan(0.8)
    expect(times.every((time, i) => i === 0 || time - times[i - 1] >= 2000)).toBe(true)

    await readTo(/^Chương 2: Tên 2$/)
    await settle(2000)
    expect(progress().at(-1)).toEqual([2, 0])
    await swipe(10)
    await swipe(4 * VIEW)
    const sent = progress().length
    await appState('background')
    expect(progress().length).toBe(sent + 1)
    const [n, offset] = progress().at(-1)!
    expect(n).toBe(2)
    expect(offset).toBe(Math.round(offset * 100) / 100)
    await appState('active')
    await settle(2000)

    // Back up over the border.
    await swipe(-5 * VIEW)
    await settle(2000)
    expect(progress().at(-1)?.[0]).toBe(1)
    await swipe(-VIEW)
    await swipe(-VIEW)
    const left = progress().length
    await back()
    expect(progress().length).toBe(left + 1)
    expect(progress().at(-1)?.[0]).toBe(1)
  })

  it('đọc xong quay lại: trang truyện hiện chương mới mà không cần kéo', async () => {
    serveReader()
    await open()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
    await fireEvent.press(link('Đọc từ đầu'))
    await rest(1000)
    expect(screen).toHavePathname(at(1))
    on(PROGRESS, () => { serveReader({ viewer: { readChapter: 1, readOffset: 0.2 } }); return saved() })
    await swipe(2 * VIEW)
    await back()
    expect(link(/^Đọc tiếp/)).toBeOnTheScreen()
    expect(reads()).toEqual([1])
  })

  it('đăng xuất giữa lúc đọc: không gửi tiến độ còn chờ', async () => {
    serveReader()
    await read(at(1))
    await settle(3000)
    await swipe(VIEW)
    await swipe(VIEW)
    const sent = progress().length
    await act(async () => { await signOut() })
    await settle(5000)
    expect(progress().length).toBe(sent)
  })

  it('cuối chương: điều hướng như web, bình luận chỉ tải khi sắp tới', async () => {
    serveReader({}, [1, 2, 3, 4].map((n) => comment(n, { chapterN: 1 })))
    publish(text(1, { paragraphs: LONG, commentCount: 4 }))
    await read(at(1))
    await swipe(rowsLeft() - 3 * VIEW)
    expect(count(LIST)).toBe(0)
    await readTo(/^Hết chương 1/)
    expect(count(LIST)).toBe(1)
    expect(screen.getByText('Lời 1')).toBeOnTheScreen()
    expect(screen.queryByText('Lời 4')).toBeNull()
    expect(link('Xem tất cả 4 bình luận')).toBeOnTheScreen()
    expect(screen.getAllByRole('button', { name: 'Chương trước' })[0]).toBeDisabled()
    // The words around it stay when the comments make the row higher.
    expect(atTop().words).toMatch(/^Hết chương 1/)
    await fireEvent.press(link('Bình luận chương 1 (4)'))
    await settle(200)
    expect(screen).toHavePathname(`${PAGE}/binh-luan`)
    expect(screen.getByText(/ · Chương 1$/)).toBeOnTheScreen()
  })
})

describe('giới hạn và lỗi', () => {
  it('429 hiện ReadTooFast như web', async () => {
    serveReader()
    on(GET(1), refused(429, READ_TOO_FAST))
    await read(at(1))
    expect(screen.getByText(READ_TOO_FAST)).toBeOnTheScreen()
    await settle(60_000)
    expect(reads()).toEqual([1])
    await fireEvent.press(screen.getByText(/^Về trang truyện/))
    await settle(200)
    expect(screen).toHavePathname(PAGE)
  })

  it('429 ở chương nối: câu báo ở cuối và Thử lại, chương đã có vẫn còn', async () => {
    serveReader()
    on(GET(2), refused(429, READ_TOO_FAST))
    await read(at(1))
    await toEnd()
    expect(screen.getByText(READ_TOO_FAST)).toBeOnTheScreen()
    expect(screen.getByText('Hết chương 1')).toBeOnTheScreen()
    publish(long(2))
    await press('Thử lại')
    await readTo(/^Chương 2: Tên 2$/)
    expect(reads()).toEqual([1, 2, 2])
  })

  it('chương đầu lỗi: Thử lại; chương không có: trang không tìm thấy', async () => {
    serveReader()
    on(GET(1), refused(500))
    const app = await read(at(1))
    expect(screen.getByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeOnTheScreen()
    expect(reads()).toEqual([1])
    publish(long(1))
    await press('Thử lại')
    await rest(1000)
    expect(atTop().words).toBe('Chương 1: Tên 1')
    await app.unmount()

    on(GET(99), refused(404))
    await read(at(99))
    expect(screen.getByText('Không tìm thấy trang')).toBeOnTheScreen()
    expect(progress()).toEqual([[1, 0]])
  })

  it.each([
    ['truyện 18+ khi chưa bật', () => serveReader({ adult: true })],
    ['truyện không có', () => { serveReader(); on(STORY, refused(404)) }],
    ['truyện tải lỗi', () => { serveReader(); on(STORY, refused(400)) }],
  ])('%s: không gọi, không đếm chương nào', async (_, serveStory) => {
    serveStory()
    await read(at(1, '?tiep=1'))
    await settle(10_000)
    expect(reads()).toEqual([])
    expect(progress()).toEqual([])
    expect(screen.queryByTestId('reader-list')).toBeNull()
    expect(link('Chương 1')).toBeOnTheScreen()
  })

  it.each(['0', 'abc', '-1', '1.5'])('số chương %s: trang không tìm thấy, không gọi gì', async (n) => {
    serveReader()
    await read(`${PAGE}/chuong/${n}`)
    expect(screen.getByText('Không tìm thấy trang')).toBeOnTheScreen()
    expect(requests.filter(({ route }) => route.includes('/chapters/'))).toEqual([])
  })
})

describe('công cụ', () => {
  it('chạm 2 lần hiện/ẩn công cụ; TalkBack có nút riêng để hiện', async () => {
    kv.remove('truyen-reader-hint')
    serveReader()
    const app = await read(at(1))
    expect(screen.getByText(HINT, { includeHiddenElements: true })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    // One tap, or two that are far apart, do nothing.
    await tap()
    await settle(400)
    await tap()
    await settle(400)
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    await twice()
    expect(button('Mục lục')).toBeOnTheScreen()
    expect(screen.getByText(`Chương 1/${TOTAL} · 13%`)).toBeOnTheScreen()
    expect(screen.queryByText(HINT, { includeHiddenElements: true })).toBeNull()
    await twice()
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hiện công cụ' })).toBeNull()
    await app.unmount()

    kv.remove('truyen-reader-hint')
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await read(at(1))
    // A screen reader takes the double tap for itself.
    expect(screen.queryByText(HINT, { includeHiddenElements: true })).toBeNull()
    await press('Hiện công cụ')
    expect(button('Mục lục')).toBeOnTheScreen()
    await press('Ẩn công cụ')
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false)
  })

  it('tên chương và phần trăm theo chương đang ở mép trên', async () => {
    serveReader()
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await twice()
    expect(screen.getByText(`Chương 2/${TOTAL} · 25%`)).toBeOnTheScreen()
    await press('Bình luận')
    expect(screen.getByText(/ · Chương 2$/)).toBeOnTheScreen()
  })

  it('Quay lại rời trình đọc; mở từ liên kết ngoài thì về trang truyện', async () => {
    serveReader()
    await open()
    await go(at(1))
    await tools('Quay lại')
    await settle(200)
    expect(screen).toHavePathname(PAGE)
  })

  it('đổi cỡ chữ, phông, giãn dòng: đoạn ở mép trên đứng yên, không gửi chỗ khác', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.4 } })
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    await read(at(3, '?tiep=1'))
    await swipe(130)
    await settle(2000)
    const before = atTop()
    const place = progress().at(-1)
    const sent = progress().length
    const size = sizeOf(/^Đoạn 2\d\. /)
    await tools('Chữ và màu')
    for (let i = 0; i < 6; i++) await press('Tăng cỡ chữ')
    await rest(1000)
    expect(sizeOf(/^Đoạn 2\d\. /)).toBeCloseTo((size / 18) * 24, 3)
    expect(atTop().words).toBe(before.words)
    expect(atTop().frac).toBeCloseTo(before.frac, 1)
    await fireEvent.press(screen.getByText('Không chân'))
    await fireEvent.press(screen.getByText('Rộng'))
    await rest(1000)
    expect(atTop().words).toBe(before.words)
    expect(atTop().frac).toBeCloseTo(before.frac, 1)
    await settle(3000)
    expect(progress().slice(sent).every(([n, offset]) => n === 3 && Math.abs(offset - place![1]) <= 0.01)).toBe(true)
    expect(reads()).toEqual([3])
  })

  it('màu nền của trình đọc cho trang, chữ và thanh công cụ; nút nền tối nhớ nền sáng cũ', async () => {
    const textSettings: TextSettings = { fontSize: 18, font: 'serif', lineHeight: 1.8, bg: 'green', width: 'md' }
    on('GET /api/v1/me', () => json({ ...AN, readerSettings: { text: textSettings, updatedAt: '2026-12-01T00:00:00.000Z' } }))
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    serveReader()
    await read(at(1))
    const colours = () => [page(), screen.getAllByText(/^Đoạn 1\. /)[0], screen.getByText('Mục lục')].map((node) => { const { backgroundColor, color } = StyleSheet.flatten(node.props.style) as { backgroundColor?: string; color?: string }; return backgroundColor ?? color })
    const of = (bg: TextSettings['bg']) => [RBG[bg].bg, RBG[bg].fg, RBG[bg].fg]
    await twice()
    expect(colours()).toEqual(of('green'))
    await press('Nền tối')
    expect(colours()).toEqual(of('black'))
    await press('Nền sáng')
    expect(colours()).toEqual(of('green'))
    expect(reads()).toEqual([1])
  })

  it('Báo lỗi gửi cho chương đang đọc, mỗi lần mở là một tờ mới', async () => {
    serveReader()
    const REPORT = `${GET(2).replace('GET', 'POST')}/reports`
    on(REPORT, saved)
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await tools('Báo lỗi')
    await press('Gửi báo lỗi')
    expect(screen.getByText('Chọn một lý do')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('radio')[0])
    await press('Gửi báo lỗi')
    expect(count(REPORT)).toBe(1)
    expect(screen.getByText(/^Đã gửi báo lỗi chương 2\./)).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
    await press('Báo lỗi')
    expect(screen.getByText('Chương 2 gặp lỗi gì?')).toBeOnTheScreen()
  })

  it('nút Back của máy đóng tờ đang mở trước, rồi mới rời trình đọc', async () => {
    serveReader()
    await open()
    await go(at(1))
    await tools('Chữ và màu')
    const sheet = modalOf(screen.getByText('Cỡ chữ'))!
    await fireEvent(sheet, 'requestClose')
    await settle(200)
    expect(screen.queryByText('Cỡ chữ')).toBeNull()
    expect(screen).toHavePathname(at(1))
    await back()
    expect(screen).toHavePathname(PAGE)
  })

  it('màn sáng khi một chương đang mở và ở trước; rời đi thì thôi', async () => {
    serveReader()
    const answer = hold(GET(1))
    await open()
    await go(at(1))
    expect(mockAwake).toBe(0)
    answer(json(long(1)))
    await rest(500)
    expect(mockAwake).toBe(1)
    await tools('Bình luận')
    expect(mockAwake).toBe(0)
    await back()
    expect(mockAwake).toBe(1)
    await back()
    expect(mockAwake).toBe(0)
  })
})

describe('mục lục', () => {
  const MANY = 3000
  const list = () => screen.getByTestId('toc-list')
  const shown = () => sheet().getAllByRole('button', { name: /^Chương \d+:/ }).map((row) => Number(/\d+/.exec(within(row).getByText(/^Chương/).children.join(''))?.[0]))
  const pages = () => requests.filter(({ route }) => route === CHAPTERS).map(({ url }) => Number(new URL(url).searchParams.get('page')))
  const sheet = () => within(modalOf(screen.getByRole('header', { name: 'Mục lục' }))!)
  const openToc = async () => { await tools('Mục lục'); await rest(1000) }
  const pick = async (name: RegExp) => { await layOut(list(), { height: VIEW, cell: 44 }); await fireEvent.press(sheet().getByRole('button', { name })); await rest(1000) }

  it('3.000 chương: mở ở chương đang đọc, tải thêm hai phía', async () => {
    serveReader({ chapterCount: MANY })
    on(CHAPTERS, ({ url }) => {
      const p = Number(new URL(url).searchParams.get('page'))
      return json({ items: Array.from({ length: 50 }, (_, i) => chapter((p - 1) * 50 + i + 1)), page: p, pageSize: 50, total: MANY, hasMore: p < 60 })
    })
    publish(text(1204, { nextN: null }))
    await read(at(1204))
    await openToc()
    // Before the list knows any size: it does not come from the top.
    expect(shown()[0]).toBe(1204)
    expect(sheet().getByRole('button', { name: /^Chương 1204:/, selected: true })).toBeOnTheScreen()
    await layOut(list(), { height: VIEW, cell: 44, y: 3 * 44 })
    expect(pages().slice(0, 2)).toEqual([25, 24])
    // Jest does not move the list as the phone does when rows come above: go to where chapter 1204 is now.
    const above = () => 50 * (25 - Math.min(...pages()))
    await layOut(list(), { height: VIEW, cell: 44, y: (above() + 3) * 44 })
    expect(shown()).toEqual(expect.arrayContaining([1200, 1201, 1204]))
    await layOut(list(), { height: VIEW, cell: 44, y: (above() + 45) * 44 })
    expect(pages()).toContain(26)
    expect(new Set(pages()).size).toBe(pages().length)
    expect(shown()).toEqual(shown().toSorted((a, b) => a - b))
  })

  it('chọn chương đang đọc hay đã nối: về đầu chương đó, không tải lại', async () => {
    serveReader()
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await swipe(5 * VIEW)
    await openToc()
    await pick(/^Chương 2:/)
    expect(atTop().words).toBe('Chương 2: Tên 2')
    await openToc()
    await pick(/^Chương 1:/)
    expect(atTop()).toMatchObject({ words: 'Chương 1: Tên 1', y: 0 })
    expect(reads().filter((n) => n < 3)).toEqual([1, 2])
    await settle(3000)
    expect(progress().at(-1)).toEqual([1, 0])
  })

  it('về đầu một chương đã nối, rồi bình luận của chương trước mới tới: chữ không bị đẩy đi', async () => {
    serveReader()
    await read(at(1))
    const answer = hold(LIST)
    await readTo(/^Chương 2: Tên 2$/)
    await openToc()
    await pick(/^Chương 2:/)
    const y = atTop().y
    answer(listOf([1, 2, 3].map((n) => comment(n, { chapterN: 1 })))({ url: 'http://x/?chapter=1' }))
    await rest(500)
    expect(atTop().words).toBe('Chương 2: Tên 2')
    expect(atTop().frac).toBeLessThan(0.05)
    expect(atTop().y).toBeGreaterThan(y)
  })

  it('chọn chương khác: mở ở đầu, bỏ chỗ đã lưu; Back rời trình đọc', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5 } })
    const app = await open()
    await go(at(3, '?tiep=1'))
    const screens = depth(app)
    await openToc()
    await pick(/^Chương 7:/)
    expect(atTop()).toMatchObject({ words: 'Chương 7: Tên 7', y: 0 })
    expect(screen).toHavePathname(at(7))
    // Back to one that this visit has loaded: from its top, and not counted again.
    await openToc()
    await pick(/^Chương 3:/)
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
    expect(reads()).toEqual([3, 7])
    expect(depth(app)).toBe(screens)
    await back()
    expect(screen).toHavePathname(PAGE)
  })

  it('đi tới số chương; số không hợp lệ thì báo', async () => {
    serveReader()
    await read(at(1))
    await openToc()
    const field = sheet().getByLabelText('Số chương')
    for (const wrong of ['0', '9', '2.5', 'x', '']) {
      await fireEvent.changeText(field, wrong)
      await fireEvent.press(sheet().getByRole('button', { name: 'Đi' }))
      expect(sheet().getByText(`Nhập số từ 1 đến ${TOTAL}`)).toBeOnTheScreen()
    }
    await fireEvent.changeText(field, '6')
    await fireEvent.press(sheet().getByRole('button', { name: 'Đi' }))
    await rest(1000)
    expect(atTop().words).toBe('Chương 6: Tên 6')
    expect(reads()).toEqual([1, 6])
  })

  it('danh sách lỗi có Thử lại', async () => {
    serveReader()
    await read(at(1))
    on(CHAPTERS, refused(400))
    await openToc()
    expect(sheet().getByText('Không tải được danh sách chương.')).toBeOnTheScreen()
    serve()
    await fireEvent.press(sheet().getByRole('button', { name: 'Thử lại' }))
    await rest(500)
    expect(sheet().getByRole('button', { name: /^Chương 1:/ })).toBeOnTheScreen()
  })
})

it('cài đặt đọc: tờ Chữ và màu gửi bản sửa sau 1 giây, đổi chương không mất bản chờ gửi', async () => {
  const PUT = 'PUT /api/v1/me/reader-settings'
  serveReader()
  on(PUT, ({ body }) => json(body))
  await read(at(1))
  await tools('Chữ và màu')
  await press('Tăng cỡ chữ')
  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
  await act(async () => router.setParams({ n: '6' }))
  await rest(500)
  expect(count(PUT)).toBe(0)
  await rest(1000)
  expect(count(PUT)).toBe(1)
  expect(requests.find(({ route }) => route === PUT)?.body).toMatchObject({ text: { fontSize: 19 } })
  expect(sizeOf(/^Đoạn 1\. /)).toBeCloseTo(19 * 1.3, 3)
})

it('app nạp kho cài đặt đọc ngay khi mở: đăng xuất xóa bản trên máy dù chưa mở trình đọc nào', async () => {
  serveReader()
  kv.set('truyen-reader-text', JSON.stringify({ fontSize: 28, owner: 'minhan' }))
  await stored('minhan')
  await open('/')
  await act(async () => { await signOut() })
  expect(kv.get('truyen-reader-text')).toBeNull()
})
