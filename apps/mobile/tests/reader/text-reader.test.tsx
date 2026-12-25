import { count, hold, json, on, requests } from '../server'
import { atTop, inView, readTo, rest, rowsLeft, swipe, toEnd, VIEW } from './phone'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { READ_TOO_FAST } from '@truyenoi/api/reader'
import { router } from 'expo-router'
import { Platform, StyleSheet } from 'react-native'
import { signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { comment, LIST } from '../comments/screen'
import { appState, leaveApp, settle } from '../lists'
import { link, open, PAGE, press, review, STORY } from '../story/screen'
import { at, GET, progress, PROGRESS, publish, reads, refused, saved, text, TOTAL } from './screen'
import { LONG, long, serveReader, read, go, back, tools } from './text-screen'

// The longest one takes 13 s beside other files.
jest.setTimeout(120_000)

const FAILED = 'Không tải được chương tiếp theo.'
const LATEST = 'Bạn đã đọc tới chương mới nhất'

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

  it.each<[string, string, object, string[]]>([
    ['theo dõi', 'PUT /api/v1/me/follows/mua-ha', { following: true }, ['Theo dõi']],
    ['chấm điểm', 'PUT /api/v1/me/reviews/mua-ha', review(1), ['Chấm điểm của bạn', '4 sao', 'Gửi đánh giá']],
  ])('%s xong khi chương vừa mở, truyện chưa tải lại được: không coi chỗ cũ là mới', async (_, route, answer, taps) => {
    // What the app knows. They may have read on elsewhere since.
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5, canReview: true } })
    await open()
    const give = hold(route)
    for (const name of taps) await press(name)
    hold(STORY)
    await act(async () => router.push(at(3, '?tiep=1') as '/toi'))
    await settle(100)
    await act(async () => give(json(answer)))
    await rest(1000)
    await settle(3000)
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
    expect(progress()).toEqual([])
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

  // A decision of the owner. Comments are not part of it.
  it('chữ của chương không chọn được, không sao chép được', async () => {
    serveReader()
    publish(text(1, { paragraphs: ['Chữ **đậm** và *nghiêng*.', '> Một câu trích.'] }))
    for (const os of ['ios', 'android'] as const) {
      const phone = jest.replaceProperty(Platform, 'OS', os)
      const app = await read(at(1))
      const words = [...screen.getAllByText(/^Chương 1: Tên 1$/, { includeHiddenElements: true }), screen.getByText('đậm'), screen.getByText(/^Chữ/), screen.getByText('Một câu trích.')]
      phone.restore()
      for (const { props } of words) expect(props.selectable).not.toBe(true)
      await app.unmount()
    }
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
