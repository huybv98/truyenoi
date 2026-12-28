import { count, hold, json, on, requests } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { AccessibilityInfo, FlatList, StyleSheet, type ViewStyle } from 'react-native'
import { settle } from '../lists'
import { button, chapter, chapterPages, CHAPTERS, link, open, PAGE, press, serve, texts } from './screen'

const TAB = `${PAGE}?tab=chapters`
const many = (total: number) => Array.from({ length: total }, (_, i) => chapter(i + 1))
/** What each request for chapters asked. */
const asked = () => requests.filter((r) => r.route === CHAPTERS).map((r) => Object.fromEntries(new URL(r.url).searchParams))
/** Numbers of the rows in the list below the title "Danh sách chương" or "Kết quả tìm kiếm". */
const rows = () => {
  const list = screen.queryByTestId('chapters')
  return list ? within(list).getAllByRole('link').map((row) => Number(/^Chương (\d+):/.exec(within(row).getByText(/^Chương/).children.join(''))![1])) : []
}
const search = async (text: string) => { await fireEvent.changeText(screen.getByLabelText('Tìm chương'), text); await settle(300); await settle(100) }

it('tab Chương: đảo thứ tự, tìm số chương, trang 50, đánh dấu chương đang đọc', async () => {
  serve({ chapterCount: 120, latestChapters: [chapter(120), chapter(119)], viewer: { readChapter: 2 } }, { chapters: many(120) })
  await open(TAB)
  expect(rows()).toEqual(many(50).map((c) => c.n))
  expect(asked()).toEqual([{ sort: 'asc', page: '1', pageSize: '50' }])
  expect(texts(/^Chương [123]: /)).toEqual(['Chương 1: Tên 1', 'Chương 2: Tên 2 · đang đọc', 'Chương 3: Tên 3'])
  expect(within(link(/Chương 1: /)).getByText('Đã đọc')).toBeOnTheScreen()
  expect(within(link(/Chương 3: /)).queryByText('Đã đọc')).toBeNull()

  await press('Trang sau')
  await settle(100)
  expect(rows()[0]).toBe(51)
  await press('3')
  await settle(100)
  expect(rows()).toHaveLength(20)
  expect(button('Trang sau')).toBeDisabled()

  // Turned around it starts again at its first page.
  await press('Mới nhất')
  await settle(100)
  expect(rows()[0]).toBe(120)
  expect(asked().at(-1)).toEqual({ sort: 'desc', page: '1', pageSize: '50' })
  await press('Cũ nhất')
  await settle(100)
  expect(rows()[0]).toBe(1)

  await search('11')
  expect(rows()).toEqual([11, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119])
  expect(screen.getByRole('header', { name: 'Kết quả tìm kiếm (11)' })).toBeOnTheScreen()
  expect(screen.queryByRole('header', { name: 'Chương mới nhất' })).toBeNull()
  // The words of the web's live region.
  const said = jest.mocked(AccessibilityInfo.announceForAccessibility)
  expect(said.mock.calls).toEqual([['Tìm thấy 11 chương']])
  await search('không có')
  expect(said.mock.calls.slice(1)).toEqual([['Tìm thấy 0 chương']])
  expect(rows()).toEqual([])
  expect(screen.getByText('Không tìm thấy chương phù hợp.')).toBeOnTheScreen()
  await search('')
  expect(screen.getByRole('header', { name: 'Chương mới nhất' })).toBeOnTheScreen()
  expect(rows()[0]).toBe(1)
})

it.each<[string, () => Promise<void>]>([
  ['sang trang', () => press('Trang sau')],
  ['đảo thứ tự', () => press('Mới nhất')],
  ['tìm', () => search('11')],
])('%s mà chưa có câu trả lời: các dòng cũ giữ đúng thời gian, không thành "0 phút"', async (_, change) => {
  const day = 24 * 3600_000
  serve({ chapterCount: 120, latestChapters: [] }, { chapters: many(120).map((c) => ({ ...c, publishedAt: new Date(Date.now() - 23.5 * day).toISOString() })) })
  await open(TAB)
  const times = () => texts(/ (phút|giờ|ngày|tháng|năm)$/)
  expect(times()).toEqual(Array.from({ length: 50 }, () => '23 ngày'))
  const answer = hold(CHAPTERS)
  await change()
  expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
  expect(times()).toEqual(Array.from({ length: 50 }, () => '23 ngày'))
  await act(async () => answer(chapterPages([chapter(7, { publishedAt: new Date(Date.now() - 2.5 * day).toISOString() })])({ url: requests.at(-1)!.url.replace(/&(q|page)=[^&]*/g, '') })))
  await settle(100)
  expect(times()).toEqual(['2 ngày'])
})

it('chữ không che vùng chạm nằm ngay trên nó: ô tìm chương, nút đảo thứ tự', async () => {
  serve()
  await open(TAB)
  // Text paints 8 above its place (src/ui/Text.tsx): a margin below 0 lies over what stands there.
  expect(StyleSheet.flatten(screen.getByRole('header', { name: 'Chương mới nhất' }).props.style as ViewStyle)?.marginTop).toBeGreaterThanOrEqual(0)
  const row = StyleSheet.flatten(button('Mới nhất').parent!.props.style as ViewStyle | undefined)
  expect(row?.paddingBottom).toBeGreaterThanOrEqual(8)
})

it('đang ở trang 3 mà tìm: hỏi trang 1 của từ mới, một lần sau khi ngừng gõ', async () => {
  serve({ chapterCount: 120 }, { chapters: many(120) })
  await open(TAB)
  await press('3')
  await settle(100)
  const before = asked().length
  await fireEvent.changeText(screen.getByLabelText('Tìm chương'), '1')
  await settle(100)
  await fireEvent.changeText(screen.getByLabelText('Tìm chương'), '12 ')
  await settle(400)
  await settle(100)
  expect(asked().slice(before)).toEqual([{ sort: 'asc', page: '1', pageSize: '50', q: '12' }])
  expect(rows()).toEqual([12, 120])
})

it('truyện 2.000 chương: mỗi lần chỉ dựng một trang; nhảy tới trang bất kỳ, danh sách về đầu', async () => {
  serve({ chapterCount: 2000 }, { chapters: many(2000) })
  await open(TAB)
  expect(rows()).toHaveLength(50)
  expect(screen.getByText('/ 40')).toBeOnTheScreen()
  const scrolled = jest.spyOn(FlatList.prototype, 'scrollToOffset')
  const jump = screen.getByLabelText('Đến trang')
  await fireEvent.changeText(jump, '3x7')
  expect(jump.props.value).toBe('37')
  await press('Đi')
  await settle(100)
  expect(rows()[0]).toBe(1801)
  expect(rows()).toHaveLength(50)
  expect(scrolled).toHaveBeenCalledTimes(1)
  scrolled.mockRestore()
  expect(button('37')).toBeSelected()
  // Beyond the end is the last page.
  await fireEvent.changeText(jump, '999')
  await fireEvent(jump, 'submitEditing')
  await settle(100)
  expect(rows()[0]).toBe(1951)
})

it('chế độ nghe: chương có audio mở trình nghe, chương không có mở trình đọc; đánh dấu chương đang nghe', async () => {
  serve({ hasAudio: true, latestChapters: [], viewer: { readChapter: 1, listenChapter: 2 } }, { chapters: [chapter(1), chapter(2, { hasAudio: true }), chapter(3)] })
  const app = await open(`${TAB}&mode=listen`)
  expect(texts(/^Chương 2: /)).toEqual(['Chương 2: Tên 2 · đang nghe'])
  expect(within(link(/Chương 1: /)).getByText('Đã nghe')).toBeOnTheScreen()
  for (const [n, target] of [[2, '/nghe/2'], [3, '/chuong/3']]) {
    await fireEvent.press(link(new RegExp(`Chương ${n}: `)))
    expect(app.getPathnameWithParams()).toBe(PAGE + target)
    await act(async () => router.back())
    await settle(600)
  }
})

it('chương khóa: chỉ có dấu khóa, không có giá', async () => {
  serve({ latestChapters: [] }, { chapters: [chapter(1, { locked: true, priceCoins: 50 })] })
  await open(TAB)
  expect(screen.getByLabelText('Đã khóa')).toBeOnTheScreen()
  expect(texts(/xu|50/)).toEqual([])
})

it('không tải được: báo và Thử lại; trang khác lỗi thì vẫn về được trang cũ', async () => {
  serve({ chapterCount: 120, latestChapters: [] }, { chapters: many(120) })
  on(CHAPTERS, () => json({}, 400))
  await open(TAB)
  expect(screen.getByText('Không tải được danh sách chương, vui lòng thử lại.')).toBeOnTheScreen()
  on(CHAPTERS, chapterPages(many(120)))
  await press('Thử lại')
  await settle(100)
  expect(rows()).toHaveLength(50)

  on(CHAPTERS, () => json({}, 400))
  await press('Trang sau')
  await settle(100)
  expect(screen.getByText('Không tải được danh sách chương, vui lòng thử lại.')).toBeOnTheScreen()
  // Not the rows of another page under this one's number.
  expect(rows()).toEqual([])
  await press('Trang trước')
  await settle(100)
  expect(rows()[0]).toBe(1)
})

it('tên tab chưa mở thì chưa hỏi danh sách chương', async () => {
  serve()
  await open()
  expect(count(CHAPTERS)).toBe(0)
})
