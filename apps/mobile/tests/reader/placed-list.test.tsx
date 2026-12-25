import { count, hold, json, on } from '../server'
import { atTop, reportAfter, rest, rowsLeft, swipe, toEnd, VIEW } from './phone'
import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { kv } from '@/api/storage'
import { settle } from '../lists'
import { button, open, press, STORY } from '../story/screen'
import { at, GET, progress, publish, reads, refused, text, TOTAL } from './screen'
import { go, read, serveReader, tools } from './text-screen'

beforeEach(() => {
  jest.useFakeTimers()
  kv.set('truyen-reader-hint', '1')
})
afterEach(() => jest.useRealTimers())

const mixed = (count: number) => Array.from({ length: count }, (_, i) => `Đoạn ${i}. ${'chữ '.repeat((i * 37) % 120)}`)
const short = (count: number) => Array.from({ length: count }, (_, i) => `Câu ${String(i).padStart(4, '0')}.`)
const LATE = [150, 300, 450, 700]

/** Whether the list lets itself be seen and moved. */
function usable(): boolean {
  let view: ReturnType<typeof screen.getByTestId> | null = screen.getByTestId('reader-list')
  const { scrollEnabled } = view.props as { scrollEnabled: boolean }
  for (; view; view = view.parent) if ((StyleSheet.flatten(view.props.style as object) as { opacity?: number } | undefined)?.opacity === 0) return false
  return scrollEnabled
}

describe('điện thoại chậm báo vị trí cuộn', () => {
  it.each(LATE.flatMap((ms): [number, string, string[], number, RegExp][] => [
    [ms, '1.500 đoạn dài ngắn', mixed(1500), 0.52, /^Đoạn 781\. /],
    [ms, '5.000 đoạn ngắn', short(5000), 0.6, /^Câu 3000\./],
  ]))('trễ %i ms, chương %s: mở đúng chỗ và không gửi chỗ nào khác', async (ms, _, paragraphs, offset, words) => {
    serveReader({ viewer: { readChapter: 3, readOffset: offset } })
    publish(text(3, { paragraphs }))
    reportAfter(ms)
    await open(at(3, '?tiep=1'))
    await rest(6000)
    expect(atTop().words).toMatch(words)
    expect(usable()).toBe(true)
    expect(progress()).toEqual([[3, offset]])
  })

  it.each(LATE)('trễ %i ms, bấm A+ bốn lần: đoạn ở mép trên đứng yên, không gửi chỗ khác', async (ms) => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.6 } })
    publish(text(3, { paragraphs: mixed(120) }))
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    await read(at(3, '?tiep=1'))
    const before = atTop()
    reportAfter(ms)
    await tools('Chữ và màu')
    for (let i = 0; i < 4; i++) {
      await press('Tăng cỡ chữ')
      await rest(200)
    }
    await rest(6000)
    expect(atTop().words).toBe(before.words)
    expect(atTop().frac).toBeCloseTo(before.frac, 1)
    expect(progress()).toEqual([[3, 0.6]])
  })

  it('quá chậm: sau 3 giây vẫn thấy chữ và cuộn được; không gửi gì tới khi người đọc kéo', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.6 } })
    publish(text(3, { paragraphs: short(5000) }))
    reportAfter(8000)
    await open(at(3, '?tiep=1'))
    await rest(2500)
    expect(usable()).toBe(false)
    await rest(500)
    expect(usable()).toBe(true)
    await rest(20_000)
    // The answers are there: something stands at the top edge.
    expect(atTop().words).toMatch(/^Câu /)
    expect(progress()).toEqual([])
    reportAfter(16)
    await swipe(2 * VIEW)
    await settle(2000)
    expect(progress().at(-1)).toEqual([3, 0.61])
  })

  it('kéo trong lúc danh sách còn trên đường: đi theo tay người đọc, không bị kéo về', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.6 } })
    publish(text(3, { paragraphs: mixed(120) }))
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    await read(at(3, '?tiep=1'))
    await tools('Chữ và màu')
    reportAfter(8000)
    await press('Tăng cỡ chữ')
    await rest(300)
    reportAfter(16)
    await swipe(-10 * VIEW)
    const place = atTop()
    await rest(20_000)
    expect(atTop()).toEqual(place)
    expect(progress().at(-1)?.[1]).toBeLessThan(0.5)
  })

  it('một lần báo bị mất: vẫn tới đúng chỗ', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.6 } })
    publish(text(3, { paragraphs: short(500) }))
    const answer = hold(GET(3))
    await open(at(3, '?tiep=1'))
    reportAfter(1_000_000)
    answer(json(text(3, { paragraphs: short(500) })))
    await rest(50)
    reportAfter(16)
    await rest(1000)
    expect(usable()).toBe(true)
    expect(atTop().words).toBe('Câu 0300.')
    expect(progress()).toEqual([[3, 0.6]])
  })
})

describe('chương cuối ngắn hơn một màn', () => {
  const SHORT = { paragraphs: ['Ngắn một.', 'Ngắn hai.'] }
  /** Opens the chapter before the last one, with the last one short. */
  const openBefore = async () => {
    serveReader()
    publish(text(TOTAL, SHORT))
    await read(at(TOTAL - 1))
  }
  const title = () => screen.getByText(/^Chương \d+\/8 · /, { includeHiddenElements: true }).children.join('')

  it.each([
    ['Chương sau', async () => {
      // As far as the buttons of chapter 7, not to the end.
      while (rowsLeft() > 500) await swipe(200)
      await fireEvent.press(screen.getAllByRole('button', { name: 'Chương sau' })[0])
      await rest(1000)
    }],
    ['mục lục', async () => {
      await tools('Mục lục')
      await rest(1000)
      await fireEvent.press(button(/^Chương 8:/))
      await rest(1000)
    }],
    ['cuộn', () => toEnd()],
  ])('tới bằng %s: là chương đang đọc, ở cuối chương', async (_, goThere) => {
    await openBefore()
    while (reads().length === 1) await swipe(200)
    expect(title()).toBe('Chương 7/8 · 88%')
    await goThere()
    expect(screen.getByText('Ngắn hai.')).toBeOnTheScreen()
    // The end of chapter 7 is still at the top edge.
    expect(atTop().words).not.toMatch(/^Chương 8/)
    expect(title()).toBe('Chương 8/8 · 100%')
    await settle(2000)
    expect(progress().at(-1)).toEqual([8, 1])

    const REPORT = `POST ${GET(8).slice(4)}/reports`
    on(REPORT, () => new Response(null, { status: 204 }))
    await tools('Báo lỗi')
    await fireEvent.press(screen.getByRole('radio', { name: 'Thiếu hoặc lặp nội dung' }))
    await press('Gửi báo lỗi')
    expect(count(REPORT)).toBe(1)
  })

  it('cuộn lên khỏi cuối danh sách: lại là chương ở mép trên', async () => {
    await openBefore()
    await toEnd()
    expect(title()).toBe('Chương 8/8 · 100%')
    await swipe(-60)
    expect(title()).toBe('Chương 7/8 · 88%')
  })

  it('chương sau còn đang tải thì chương ở mép trên vẫn là chương đang đọc; hết chương thì đổi, không cần cuộn', async () => {
    serveReader()
    publish(text(2, SHORT))
    const answer = hold(GET(3))
    await read(at(1))
    await toEnd()
    await settle(2000)
    expect(reads()).toEqual([1, 2, 3])
    expect(title()).toBe('Chương 1/8 · 13%')
    expect(progress().at(-1)?.[0]).toBe(1)
    answer(refused(404)())
    await settle(2000)
    expect(title()).toBe('Chương 2/8 · 25%')
    expect(progress().at(-1)).toEqual([2, 1])
  })

  it.each([
    ['chỗ lưu ở chương cuối ngắn', TOTAL, 0.4, true],
    ['chỗ lưu ở cuối chương trước nó', TOTAL - 1, 1, true],
    ['máy chủ không cho biết chỗ lưu', TOTAL, 0.4, false],
  ])('%s: không gửi gì tới khi người đọc kéo', async (_, n, readOffset, known) => {
    serveReader({ viewer: { readChapter: n, readOffset } })
    publish(text(TOTAL, SHORT))
    if (known) await read(at(n, '?tiep=1'))
    else {
      await open()
      on(STORY, refused(400))
      await go(at(n, '?tiep=1'))
      await rest(4000)
    }
    await settle(5000)
    expect(screen.getByTestId('reader-list')).toBeOnTheScreen()
    const start = progress().filter(([chapter, offset]) => chapter !== n || offset !== readOffset)
    expect(start).toEqual([])
    await swipe(VIEW)
    await settle(2000)
    expect(progress().at(-1)).toEqual([8, 1])
  })
})

it('cuộn lên rồi quay xuống: chương sau vẫn được nối khi còn khoảng 600 dp', async () => {
  serveReader()
  hold(GET(2))
  await read(at(1))
  await swipe(rowsLeft() - 1500)
  await swipe(-2 * VIEW)
  expect(reads()).toEqual([1])
  while (reads().length === 1) await swipe(50)
  expect(rowsLeft()).toBeLessThanOrEqual(600)
  expect(rowsLeft()).toBeGreaterThan(450)
})
