import { count, hold, json, offline, on, online, story } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { leaveApp, settle } from '../lists'
import { phone, resetPhone } from '../listen/native-audio'
import { play, run } from '../listen/screen'
import { PROGRESS, publish, saved, text, TOTAL, at } from '../reader/screen'
import { back, go } from '../reader/text-screen'
import { button, chapter, open, press, serve } from '../story/screen'
import { changePerson, FAILED, LIBRARY, serveLibrary, tabOf } from './screen'

const item = (n: number, readChapter: number | null = 3, newChapters = 0) => ({ story: story(n), readChapter, lastReadAt: '2026-12-01T00:00:00.000Z', newChapters })
const mine = (readChapter: number) => ({ ...item(1, readChapter), story: story(1, { slug: 'mua-ha', title: 'Mưa hạ', chapterCount: TOTAL }) })

const rows = () => screen.queryAllByTestId('library-row')
const said = (row: ReturnType<typeof rows>[number]) => within(row).getAllByText(/./).map((text) => text.children.join(''))
const tab = (name: RegExp) => fireEvent.press(button(name))
const pull = () => act(async () => { (screen.getByTestId('library').props.refreshControl as { props: { onRefresh(): void } }).props.onRefresh() })

beforeEach(resetPhone)

describe('tủ truyện', () => {
  it('hai tab, đúng thứ tự và chữ như web; chạm một dòng mở trang truyện', async () => {
    serveLibrary({
      reading: [item(1), item(2, null)],
      following: [item(3, null, 2), { ...item(4, null), story: story(4, { type: 'comic', status: 'completed' }) }],
    })
    await open('/tu-truyen')
    expect(screen.getAllByRole('button', { name: /^(Đang đọc|Theo dõi)/ }).map((b) => b.props.accessibilityLabel ?? within(b).getByText(/./).children.join(''))).toEqual(['Đang đọc (2)', 'Theo dõi (2)'])
    expect(rows().map(said)).toEqual([
      ['Truyện 1', 'Tiểu thuyết · Đang ra', 'Đang đọc: 3/10 chương'],
      ['Truyện 2', 'Tiểu thuyết · Đang ra', 'Đang đọc: 0/10 chương'],
    ])
    await tab(/^Theo dõi/)
    expect(rows().map(said)).toEqual([
      ['Truyện 3', 'Tiểu thuyết · Đang ra', '2 chương mới'],
      ['Truyện 4', 'Truyện tranh · Hoàn thành', 'Mới nhất: chương 10'],
    ])
    await fireEvent.press(rows()[0])
    await settle()
    expect(screen).toHavePathname('/truyen/truyen-3')
  })

  it('tab trống: lời như web và nút sang Khám phá', async () => {
    serveLibrary({})
    await open('/tu-truyen')
    expect(screen.getByText('Chưa đọc truyện nào.')).toBeOnTheScreen()
    await tab(/^Theo dõi/)
    expect(screen.getByText('Chưa theo dõi truyện nào.')).toBeOnTheScreen()
    await press('Khám phá truyện')
    expect(screen).toHavePathname('/kham-pha')
  })

  it('tải lần đầu lỗi: thẻ lỗi, Thử lại tải lại', async () => {
    on(LIBRARY, () => json({}, 400))
    await open('/tu-truyen')
    expect(screen.getByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeOnTheScreen()
    serveLibrary({ reading: [item(1)] })
    await press('Thử lại')
    await settle(1500)
    expect(rows()).toHaveLength(1)
  })

  it('kéo xuống tải cả hai tab, dòng cũ ở lại; lỗi thì một thông báo ngắn', async () => {
    serveLibrary({ reading: [item(1)] })
    await open('/tu-truyen')
    const slow = hold(LIBRARY)
    await pull()
    expect(count(LIBRARY)).toBe(4)
    expect(rows()).toHaveLength(1)
    await act(async () => slow(json([item(1, 7)])))
    await settle()
    expect(screen.getByText('Đang đọc: 7/10 chương')).toBeOnTheScreen()

    offline()
    await pull()
    await settle(8000)
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
    expect(rows()).toHaveLength(1)
    await settle(5000)
    expect(screen.queryByText(FAILED)).toBeNull()
    await fireEvent.press(screen.getByRole('tab', { name: 'Tôi' }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Tủ truyện' }))
    await settle()
    expect(screen.queryByText(FAILED)).toBeNull()
    await pull()
    await settle(8000)
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
    online()
  })

  it('hai tab lỗi cách nhau một lúc: vẫn một thông báo', async () => {
    serveLibrary({ reading: [item(1)] })
    await open('/tu-truyen')
    let late!: () => void
    const held = new Promise<void>((resolve) => { late = resolve })
    on(LIBRARY, async ({ url }) => { if (tabOf(url) === 'following') await held; return json({}, 400) })
    await pull()
    await settle(1000)
    await act(async () => late())
    await settle()
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
  })

  it('về lại sau hơn một phút thì tải lại, sớm hơn thì không', async () => {
    serveLibrary({ reading: [item(1)] })
    await open('/tu-truyen')
    await leaveApp(30_000)
    expect(count(LIBRARY)).toBe(2)
    serveLibrary({ reading: [item(1, 8)] })
    await leaveApp(31_000)
    expect(screen.getByText('Đang đọc: 8/10 chương')).toBeOnTheScreen()
  })

  it('đọc xong một chương rồi về tủ: chương đang đọc đã đổi, không cần kéo', async () => {
    let readChapter = 2
    on(LIBRARY, ({ url }) => json(tabOf(url) === 'reading' ? [mine(readChapter)] : []))
    serve({ chapterCount: TOTAL }, { chapters: [chapter(3)] })
    publish(text(3))
    on(PROGRESS, ({ body }) => { readChapter = (body as { n: number }).n; return saved() })
    await open('/tu-truyen')
    expect(screen.getByText(`Đang đọc: 2/${TOTAL} chương`)).toBeOnTheScreen()
    await go(at(3))
    await back()
    expect(screen.getByText(`Đang đọc: 3/${TOTAL} chương`)).toBeOnTheScreen()
  })

  // As the server does it: listening leaves the chapter of the reading tab alone and moves the story to the top.
  it('đang nghe mà sang chương: thứ tự đổi ngay trên tủ, không nhấp nháy khung chờ, danh sách không dựng lại', async () => {
    let heard = false
    const shelf = () => (heard ? [mine(1), item(2)] : [item(2), mine(1)])
    on(LIBRARY, ({ url }) => json(tabOf(url) === 'reading' ? shelf() : []))
    await play(1)
    on(PROGRESS, saved)
    await act(async () => router.push('/tu-truyen'))
    await run(1000)
    expect(rows().map((row) => said(row)[0])).toEqual(['Truyện 2', 'Mưa hạ'])
    const list = screen.getByTestId('library')
    heard = true
    const slow = hold(LIBRARY)
    const before = count(LIBRARY)
    await run((phone.length + 15) * 1000)
    expect(count(LIBRARY)).toBeGreaterThan(before)
    expect(rows()).toHaveLength(2)
    expect(screen.queryByLabelText('Đang tải')).toBeNull()
    await act(async () => slow(json(shelf())))
    await settle()
    expect(rows().map((row) => said(row)[0])).toEqual(['Mưa hạ', 'Truyện 2'])
    expect(screen.getByTestId('library')).toBe(list)
  })

  it('đổi người trên cùng máy: không thấy tủ của người trước, kể cả câu trả lời tới muộn', async () => {
    serveLibrary({ reading: [item(1)], following: [item(2)] })
    await open('/tu-truyen')
    expect(screen.getByText('Truyện 1')).toBeOnTheScreen()
    // The first person's reload is still on its way when they leave.
    const late = hold(LIBRARY)
    await pull()
    const theirs = hold(LIBRARY)
    await changePerson()
    await fireEvent.press(screen.getByRole('tab', { name: 'Tủ truyện' }))
    await settle()
    expect(screen.queryByText('Truyện 1')).toBeNull()
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    await act(async () => late(json([item(1)])))
    await settle()
    expect(screen.queryByText('Truyện 1')).toBeNull()
    await act(async () => theirs(json([item(9)])))
    await settle()
    expect(screen.getByText('Truyện 9')).toBeOnTheScreen()
    expect(screen.queryByText('Truyện 1')).toBeNull()
  })
})
