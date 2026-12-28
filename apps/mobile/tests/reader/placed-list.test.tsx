import { count, hold, json, on } from '../server'
import { atTop, glide, reportAfter, rest, rowsLeft, swipe, toEnd, VIEW } from './phone'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text, View } from 'react-native'
import { kv } from '@/api/storage'
import { PlacedList } from '@/reader/PlacedList'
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

describe('chỗ đã lưu, rồi danh sách đổi vị trí mà không có ngón tay kéo', () => {
  const SHORT = { paragraphs: ['Ngắn một.', 'Ngắn hai.'] }
  const title = () => screen.getByText(/^Chương \d+\/8 · /, { includeHiddenElements: true }).children.join('')

  it('trình đọc màn hình hay bàn phím đưa tới cuối: chương cuối ngắn là chương đang đọc', async () => {
    serveReader({ viewer: { readChapter: TOTAL - 1, readOffset: 0.5 } })
    publish(text(TOTAL, SHORT))
    await read(at(TOTAL - 1, '?tiep=1'))
    for (let before = -1; before !== atTop().y;) {
      before = atTop().y
      await glide(Math.max(VIEW, rowsLeft()))
    }
    await settle(2000)
    expect(title()).toBe('Chương 8/8 · 100%')
    expect(progress().at(-1)).toEqual([8, 1])
  })

  /** Rows of these heights in the list itself, over a foot. Opens 1 dp into row 20, or as near to it as the end lets it. */
  const place = async (heights: number[], foot: number) => {
    const onSpot = jest.fn()
    const list = (now: number[], nowFoot: number) => (
      <PlacedList
        rows={now.map((height, i) => ({ key: String(i), kind: 'p', height }))}
        renderRow={({ key, height }) => <View style={{ height }}><Text>{key}</Text></View>}
        footer={<View style={{ height: nowFoot }} />}
        start={{ index: 20, frac: 0 }} resumed ended layout="" onSpot={onSpot} onNearEnd={() => {}}
      />
    )
    const view = await render(list(heights, foot))
    await rest(1000)
    onSpot.mockClear()
    return { onSpot, change: async (now: number[], nowFoot = foot) => { await view.rerender(list(now, nowFoot)); await rest(1000) } }
  }
  const rows = (count: number, own: Record<number, number> = {}) => Array.from({ length: count }, (_, i) => own[i] ?? 100)

  // `step`: a small one of the person is enough, also when the list has moved by more. Only where Android may still move the
  // list a second time, less than that is not taken for a person's.
  it.each<[string, number, number[], number, number, number]>([
    ['chân ngắn lại', 24, rows(24), 40, -60, -30],
    ['hàng dưới mép trên ngắn lại', 24, rows(24, { 22: 30 }), 100, -70, -30],
    ['hàng trên mép trên cao lên', 24, rows(24, { 14: 180 }), 100, 80, -30],
    ['hàng trên mép trên ngắn lại', 24, rows(24, { 14: 30 }), 100, -70, -80],
    ['hàng trên cao lên, chân ngắn lại', 24, rows(24, { 14: 120 }), 40, -40, -30],
    ['giữa danh sách, hàng trên cao lên', 60, rows(60, { 17: 180 }), 100, 80, -30],
    ['giữa danh sách, hàng trên ngắn lại', 60, rows(60, { 17: 30 }), 100, -70, -30],
  ])('%s: danh sách tự dời, không báo gì; người đọc cuộn thì báo', async (_, count, after, foot, by, step) => {
    const { onSpot, change } = await place(rows(count), 100)
    const { y } = atTop()
    await change(after, foot)
    expect(atTop().y - y).toBeCloseTo(by, -0.5)
    expect(onSpot).not.toHaveBeenCalled()
    await glide(step)
    expect(onSpot).toHaveBeenCalled()
    await glide(50 * VIEW)
    expect(onSpot).toHaveBeenLastCalledWith({ index: count - 1, frac: 1 })
  })

  it('chân ngắn lại rồi dài ra, người đọc xuống tới cuối: báo cuối hàng cuối', async () => {
    const { onSpot, change } = await place(rows(24), 100)
    await change(rows(24), 40)
    await change(rows(24), 100)
    expect(onSpot).not.toHaveBeenCalled()
    await glide(60)
    expect(onSpot).toHaveBeenLastCalledWith({ index: 23, frac: 1 })
  })

  it.each<[string, number, Record<number, number>[], number[], number]>([
    ['chậm, báo từng lần dời một', 60, [{ 17: 180 }, { 17: 150 }], [80, 50], 110],
    ['Android, ở cuối danh sách, lùi hai lần cho một hàng trên ngắn lại', 24, [{ 14: 30 }], [-70, -140], -180],
    ['Android, như trên nhưng báo gộp một lần', 24, [{ 14: 30 }], [-140], -180],
  ])('điện thoại %s: không báo gì; người đọc cuộn thì báo', async (_, count, changes, own, person) => {
    const { onSpot, change } = await place(rows(count), 100)
    const { y } = atTop()
    // This test makes the reports itself.
    reportAfter(1_000_000)
    for (const one of changes) await change(rows(count, one))
    const height = [100, ...rows(count, changes.at(-1))].reduce((sum, row) => sum + row)
    const tell = (by: number) => act(async () => {
      (screen.getByTestId('reader-list').props as { onScroll: (event: object) => void })
        .onScroll({ nativeEvent: { contentOffset: { x: 0, y: y + by }, contentSize: { width: 390, height }, layoutMeasurement: { width: 390, height: VIEW } } })
    })
    for (const by of own) await tell(by)
    expect(onSpot).not.toHaveBeenCalled()
    await tell(person)
    expect(onSpot).toHaveBeenCalled()
  })
})
