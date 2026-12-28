import { count, hold, json, offline, on, online, requests } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { currentSession } from '@/api/auth'
import { qk } from '@/api/queries'
import { StyleSheet, type ViewStyle } from 'react-native'
import { leaveApp, settle } from '../lists'
import { resetPhone } from '../listen/native-audio'
import { arriveInFront } from '../push/native-notifications'
import { depth } from '../depth'
import { play } from '../listen/screen'
import { PROGRESS, publish, saved, text, at } from '../reader/screen'
import { back, go } from '../reader/text-screen'
import { button, chapter, open, press, serve } from '../story/screen'
import { bell, changePerson, FAILED, notice, noticePages, NOTICES, READ, READ_ALL, sent } from './screen'

const ALL = 'Đánh dấu đã đọc hết'
const EMPTY = 'Chưa có thông báo nào.'
const done = () => new Response(null, { status: 204 })

/** The server's notices; marking one changes what it answers next. */
function serveNotices(all: ReturnType<typeof notice>[]) {
  on(NOTICES, noticePages(() => all))
  for (const item of all) on(READ(item.id), () => { item.read = true; return done() })
  on(READ_ALL, () => { all.forEach((item) => { item.read = true }); return done() })
  return all
}
const row = (text: string) => screen.getByRole('link', { name: new RegExp(`^${text},`) })
const labels = () => screen.queryAllByRole('link', { name: /^Tin \d+,/ }).map((node) => node.props.accessibilityLabel as string)
const tap = async (words: string) => { await fireEvent.press(row(words)); await settle() }
const list = () => screen.getByTestId('notices')
/** Jest's FlashList is 900 high and each row 100: scrolls there and lets the answers come. */
async function scroll(y: number) {
  await fireEvent.scroll(list(), { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 9000 }, layoutMeasurement: { width: 400, height: 900 } } })
  await settle(200)
}
/** The numbers of the notices that are mounted. */
const shown = () => labels().map((label) => Number(/\d+/.exec(label)![0])).sort((a, b) => a - b)
/** How far down a row lies. Rows with the same key would share one place and leave a gap. */
function top(text: string): number {
  for (let node: ReturnType<typeof list> | null = row(text); node; node = node.parent) {
    const style = StyleSheet.flatten(node.props.style as ViewStyle | undefined)
    if (style?.position === 'absolute' && typeof style.top === 'number') return style.top
  }
  throw new Error(`${text} is in no row`)
}
const page2 = () => requests.filter((r) => r.url.endsWith('page=2')).length

beforeEach(resetPhone)

describe('thông báo', () => {
  it('chữ, tuổi và dấu chưa đọc như web', async () => {
    serveNotices([notice(1, { kind: 'new_chapter' }), notice(2, { kind: 'system', read: true })])
    await open('/thong-bao')
    expect(screen.getByRole('link', { name: 'Thông báo' })).toBeOnTheScreen()
    expect(labels()).toEqual(['Tin 1, 2 giờ trước, Chưa đọc', 'Tin 2, 2 giờ trước'])
    expect(button(ALL)).toBeOnTheScreen()
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
  })

  it('chưa có gì: lời như web, không có nút đọc hết', async () => {
    serveNotices([])
    await open('/thong-bao')
    expect(screen.getByText(EMPTY)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: ALL })).toBeNull()
  })

  it('mở màn là hỏi lại số chưa đọc và danh sách', async () => {
    const all = serveNotices([notice(1)])
    await open('/')
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    all.unshift(notice(2))
    await press(bell())
    expect(row('Tin 2')).toBeOnTheScreen()
    expect(bell()).toBe('Thông báo, 2 chưa đọc')
  })

  it('chạm thông báo: đánh dấu đã đọc, số ở chuông giảm 1, mở đúng màn; chạm lại không giảm nữa', async () => {
    serveNotices([notice(1), notice(2)])
    await open('/thong-bao')
    const put = hold(READ('n1'))
    await tap('Tin 1')
    expect(screen).toHavePathname('/truyen/truyen-1')
    expect(sent(READ('n1'))).toBe(1)
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    await act(async () => router.back())
    await settle(600)
    await tap('Tin 1')
    expect(sent(READ('n1'))).toBe(1)
    await act(async () => router.back())
    await settle()
    expect(labels()[0]).toBe('Tin 1, 2 giờ trước')
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    await act(async () => put(done()))
  })

  it('đường dẫn bị từ chối: vẫn đánh dấu đã đọc, không mở gì; lỗi khi đánh dấu thì im lặng', async () => {
    serveNotices([notice(1, { href: '//evil.com' })])
    on(READ('n1'), () => json({}, 400))
    await open('/thong-bao')
    await tap('Tin 1')
    expect(screen).toHavePathname('/thong-bao')
    expect(sent(READ('n1'))).toBe(1)
    expect(labels()).toEqual(['Tin 1, 2 giờ trước'])
    expect(bell()).toBe('Thông báo')
    expect(screen.queryByText(FAILED)).toBeNull()
  })

  it('câu trả lời cũ đang trên đường không đưa số cũ trở lại', async () => {
    const all = serveNotices([notice(1, { href: '//evil.com' }), notice(2)])
    const before = all.map((item) => ({ ...item }))
    await open('/thong-bao')
    const old = hold(NOTICES)
    await leaveApp(61_000)
    const put = hold(READ('n1'))
    await tap('Tin 1')
    await act(async () => old(noticePages(() => before)({ url: 'http://x/' })))
    await settle()
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    expect(labels()[0]).toBe('Tin 1, 2 giờ trước')
    on(NOTICES, noticePages(() => all))
    await act(async () => put(done()))
  })

  it('hỏi sau khi chạm mà máy chủ chưa kịp ghi: đánh dấu xong thì số lại đúng', async () => {
    const all = serveNotices([notice(1, { href: '//evil.com' }), notice(2)])
    const before = all.map((item) => ({ ...item }))
    await open('/thong-bao')
    const put = hold(READ('n1'))
    await tap('Tin 1')
    on(NOTICES, noticePages(() => before))
    await leaveApp(61_000)
    expect(bell()).toBe('Thông báo, 2 chưa đọc')
    await act(async () => put(done()))
    await settle()
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    expect(labels()[0]).toBe('Tin 1, 2 giờ trước')
  })

  it('chuông trên màn thông báo không chồng thêm màn thứ hai', async () => {
    serveNotices([notice(1)])
    const app = await open('/')
    await press(bell())
    expect(depth(app)).toBe(1)
    await settle(600)
    await press(bell())
    expect(depth(app)).toBe(1)
  })

  // What is written into the cache must not pass for a load: a call that was stopped is made again, and old stays old.
  describe('đánh dấu và đóng màn không làm số cũ thành mới', () => {
    const goBack = async () => { await act(async () => router.back()); await settle(100) }
    const opened = async () => { await settle(600); await press(bell()) }

    it.each([['được ghi', 204, 1], ['không ghi được', 400, 2]])('chạm lúc màn đang tải lại, đánh dấu %s: vẫn hỏi lại', async (_, status, unread) => {
      const all = serveNotices([notice(1)])
      if (status !== 204) on(READ('n1'), () => json({}, status))
      await open('/')
      all.unshift(notice(2))
      hold(NOTICES)
      await opened()
      on(NOTICES, noticePages(() => all))
      await tap('Tin 1')
      await settle(20_000)
      await goBack()
      expect(row('Tin 2')).toBeOnTheScreen()
      expect(bell()).toBe(`Thông báo, ${unread} chưa đọc`)
    })

    it('chạm lúc đang tải lại sau khi quay về app: thông báo mới vẫn tới', async () => {
      const all = serveNotices([notice(1, { href: '//evil.com' })])
      await open('/thong-bao')
      all.unshift(notice(2))
      hold(NOTICES)
      await leaveApp(3600_000)
      on(NOTICES, noticePages(() => all))
      await tap('Tin 1')
      expect(row('Tin 2')).toBeOnTheScreen()
      expect(bell()).toBe('Thông báo, 1 chưa đọc')
    })

    it('đọc hết lúc đang tải lại: thông báo mới vẫn tới', async () => {
      const all = serveNotices([notice(1)])
      await open('/thong-bao')
      hold(NOTICES)
      await leaveApp(3600_000)
      on(NOTICES, noticePages(() => all))
      // The server marks what it has; this one comes right after.
      on(READ_ALL, () => { all.forEach((item) => { item.read = true }); all.unshift(notice(2)); return done() })
      await press(ALL)
      await settle(100)
      expect(row('Tin 2')).toBeOnTheScreen()
      expect(bell()).toBe('Thông báo, 1 chưa đọc')
    })

    it.each([['một trang', 1], ['hai trang', 25]])('đóng màn sau hai phút, %s: chuông vẫn hỏi lại', async (_, length) => {
      const all = serveNotices(Array.from({ length }, (_, i) => notice(i + 1, { read: true })))
      await open('/')
      await press(bell())
      if (length > 20) await scroll(1200)
      await settle(100)
      all.unshift(notice(99))
      await act(async () => { jest.setSystemTime(Date.now() + 120_000) })
      const before = count(NOTICES)
      await goBack()
      expect(bell()).toBe('Thông báo, 1 chưa đọc')
      // The bell needs one page, however many the list had.
      expect(count(NOTICES)).toBe(before + 1)
    })

    it.each([['chạm một thông báo', 1], ['đóng màn có hai trang', 25]])('dữ liệu đã bị báo là cũ thì %s vẫn để nó cũ', async (_, length) => {
      serveNotices(Array.from({ length }, (_, i) => notice(i + 1, { href: '//evil.com' })))
      await open('/')
      await press(bell())
      if (length > 20) await scroll(1200)
      // As a saved place does it while nothing may be loaded.
      await act(() => currentSession().queries.invalidateQueries({ queryKey: qk.notifications, refetchType: 'none' }))
      if (length === 1) await tap('Tin 1')
      const before = count(NOTICES)
      await goBack()
      expect(count(NOTICES)).toBeGreaterThan(before)
    })
  })

  it('loại thông báo lạ bị bỏ qua, phần còn lại vẫn hiện', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    on(NOTICES, noticePages(() => [notice(1), { ...notice(2), kind: 'gift' }, notice(3)]))
    await open('/thong-bao')
    expect(labels().map((label) => label.split(',')[0])).toEqual(['Tin 1', 'Tin 3'])
  })

  it('cả trang đầu là loại lạ: hỏi tiếp trang sau, không báo là trống', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const pages = noticePages(() => [...Array.from({ length: 20 }, (_, i) => ({ ...notice(i), kind: 'gift' })), notice(21)])
    let second!: () => void
    const held = new Promise<void>((resolve) => { second = resolve })
    on(NOTICES, async (req) => { if (req.url.endsWith('page=2')) await held; return pages(req) })
    await open('/thong-bao')
    expect(page2()).toBe(1)
    expect(screen.queryByText(EMPTY)).toBeNull()
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    await act(async () => second())
    await settle(100)
    expect(row('Tin 21')).toBeOnTheScreen()
  })

  it('cuộn gần cuối thì tải trang sau; thông báo mới đẩy trang đi không làm dòng nào lặp', async () => {
    const all = serveNotices(Array.from({ length: 30 }, (_, i) => notice(i + 1)))
    await open('/thong-bao')
    all.unshift(notice(99))
    expect(page2()).toBe(0)
    await scroll(1200)
    await scroll(1800)
    // Notice 20 moved down to page 2 meanwhile.
    expect(page2()).toBe(1)
    expect(shown().filter((n) => n >= 19)).toEqual([19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30])
    const tops = Array.from({ length: 12 }, (_, i) => top(`Tin ${19 + i}`))
    expect(tops.slice(1).map((y, i) => Math.round(y - tops[i]))).toEqual(Array(11).fill(Math.round(tops[1] - tops[0])))
  })

  it.each<[string, () => Promise<void>]>([
    ['mở một thông báo, đọc hơn một phút rồi quay lại', async () => {
      await tap('Tin 41')
      expect(screen).toHavePathname('/truyen/truyen-41')
      jest.setSystemTime(Date.now() + 61_000)
      await back()
    }],
    ['một thông báo tới khi app đang mở', () => act(() => arriveInFront({ id: 'n99', tag: 'n99', body: 'Tin 99', data: null }))],
    ['rời app hơn một phút', () => leaveApp(61_000)],
  ])('đang ở trang thứ ba, %s: tải lại cả ba trang, chỗ đang xem đứng yên', async (_, reload) => {
    const all = serveNotices(Array.from({ length: 70 }, (_, i) => notice(i + 1)))
    await open('/thong-bao')
    for (const y of [1200, 3200]) await scroll(y)
    const [before, places] = [count(NOTICES), shown()]
    expect(places).toContain(41)
    all.unshift(notice(99))
    const late: (() => void)[] = []
    on(NOTICES, async (req) => {
      if (!req.url.endsWith('page=1')) await new Promise<void>((resolve) => late.push(resolve))
      return noticePages(() => all)(req)
    })
    await reload()
    await settle(100)
    for (const further of [1, 2]) {
      expect(count(NOTICES)).toBe(before + 1 + further)
      expect(shown()).toEqual(places)
      await act(async () => late.shift()!())
      await settle(100)
    }
    // The new one has pushed the others along by one.
    expect(shown()).toEqual(places.map((n) => n - 1))
    expect(count(NOTICES)).toBe(before + 3)
  })

  it('trang sau không có gì mới: tự hỏi tiếp', async () => {
    const first = Array.from({ length: 20 }, (_, i) => notice(i + 1))
    // The second page repeats the first: new notices pushed everything along.
    on(NOTICES, noticePages(() => [...first, ...first, notice(41)]))
    await open('/thong-bao')
    // One scroll: the list says "end" once, and the repeated page does not make it say so again.
    await scroll(1200)
    await settle(100)
    expect(requests.filter((r) => r.url.endsWith('page=3'))).toHaveLength(1)
  })

  it('trang sau lỗi: chỉ nút Thử lại hỏi lại', async () => {
    const all = Array.from({ length: 21 }, (_, i) => notice(i + 1))
    const pages = noticePages(() => all)
    on(NOTICES, (req) => (req.url.endsWith('page=2') ? json({}, 400) : pages(req)))
    await open('/thong-bao')
    await scroll(1200)
    await settle(8000)
    expect(screen.getByText('Không tải thêm được.')).toBeOnTheScreen()
    const asked = page2()
    await scroll(1100)
    expect(page2()).toBe(asked)
    const slow = hold(NOTICES)
    await press('Thử lại')
    expect(screen.getByText('Đang tải thêm…')).toBeOnTheScreen()
    expect(screen.queryByText('Không tải thêm được.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()
    await act(async () => slow(pages({ url: 'http://x/?page=2' })))
    on(NOTICES, pages)
    await scroll(1300)
    expect(row('Tin 21')).toBeOnTheScreen()
  })

  it('đánh dấu lúc đang tải trang sau: trang đó được hỏi lại, không mất', async () => {
    const all = serveNotices(Array.from({ length: 21 }, (_, i) => notice(i + 1)))
    const pages = noticePages(() => all)
    let first = true
    // The first call for page 2 never answers.
    on(NOTICES, (req) => (req.url.endsWith('page=2') && first ? (first = false, new Promise<Response>(() => {})) : pages(req)))
    await open('/thong-bao')
    await scroll(1200)
    expect(page2()).toBe(1)
    await press(ALL)
    await settle(100)
    expect(page2()).toBe(2)
    await scroll(1300)
    expect(row('Tin 21')).toBeOnTheScreen()
  })

  it('Đánh dấu đã đọc hết: khoá nút trong lúc chạy, xong thì hết dấu và hết số', async () => {
    serveNotices([notice(1), notice(2)])
    await open('/thong-bao')
    const put = hold(READ_ALL)
    await press(ALL)
    expect(button(ALL)).toBeDisabled()
    expect(bell()).toBe('Thông báo, 2 chưa đọc')
    await act(async () => put(done()))
    await settle()
    expect(screen.queryByRole('button', { name: ALL })).toBeNull()
    expect(labels()).toEqual(['Tin 1, 2 giờ trước', 'Tin 2, 2 giờ trước'])
    expect(bell()).toBe('Thông báo')
  })

  it('Đánh dấu đã đọc hết bị lỗi thì báo và giữ nguyên', async () => {
    serveNotices([notice(1), notice(2)])
    on(READ_ALL, () => json({}, 500))
    await open('/thong-bao')
    await press(ALL)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(button(ALL)).toBeEnabled()
    expect(labels()).toEqual(['Tin 1, 2 giờ trước, Chưa đọc', 'Tin 2, 2 giờ trước, Chưa đọc'])
    expect(bell()).toBe('Thông báo, 2 chưa đọc')
  })

  it('tải lần đầu lỗi: thẻ lỗi; tải lại lỗi thì giữ danh sách và báo ngắn', async () => {
    on(NOTICES, () => json({}, 400))
    await open('/thong-bao')
    expect(screen.getByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeOnTheScreen()
    serveNotices([notice(1)])
    await press('Thử lại')
    await settle(1500)
    expect(row('Tin 1')).toBeOnTheScreen()
    offline()
    await leaveApp(61_000)
    await settle(8000)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(row('Tin 1')).toBeOnTheScreen()
    await settle(5000)
    expect(screen.queryByText(FAILED)).toBeNull()
    await leaveApp(61_000)
    await settle(8000)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    online()
  })

  it('mở lại màn sau một lần lỗi: không báo lại lỗi cũ; lỗi mới thì báo', async () => {
    serveNotices([notice(1)])
    await open('/')
    await press(bell())
    offline()
    await leaveApp(61_000)
    await settle(8000)
    await settle(5000)
    // The bell asks again on the way back, and fails too: the error is still there when the screen opens.
    await act(async () => router.back())
    await settle(8000)
    // The home screen says so for its own reload.
    await settle(5000)
    online()
    expect(screen.queryByText(FAILED)).toBeNull()
    const slow = hold(NOTICES)
    await press(bell())
    expect(screen.queryByText(FAILED)).toBeNull()
    await act(async () => slow(json({}, 400)))
    await settle()
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
  })

  it('rời trình đọc: số trên chuông theo máy chủ', async () => {
    const all = serveNotices([notice(1, { kind: 'new_chapter' })])
    serve({}, { chapters: [chapter(3)] })
    publish(text(3))
    // Saving the place marks the notice of the new chapter as read on the server.
    on(PROGRESS, () => { all[0].read = true; return saved() })
    await open('/')
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
    await go(at(3))
    await back()
    expect(bell()).toBe('Thông báo')
  })

  it('đang nghe: nút và dòng cuối nằm trên trình phát nhỏ', async () => {
    serveNotices([notice(1)])
    await play(1)
    await act(async () => router.push('/thong-bao'))
    await settle(100)
    await fireEvent(screen.getByLabelText('Trình phát nhỏ'), 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 60 } } })
    let room = 0
    for (let node: ReturnType<typeof list> | null = list(); node; node = node.parent) room += Number((StyleSheet.flatten(node.props.style) as ViewStyle | undefined)?.paddingBottom ?? 0)
    expect(room).toBe(60)
  })

  it('đổi người trên cùng máy: không thấy thông báo và số của người trước, kể cả câu trả lời tới muộn', async () => {
    const before = serveNotices([notice(1, { href: '//evil.com' }), notice(2)])
    await open('/thong-bao')
    const put = hold(READ('n1'))
    await tap('Tin 1')
    const late = hold(NOTICES)
    await leaveApp(61_000)
    expect(count(NOTICES)).toBeGreaterThan(1)
    const theirs = hold(NOTICES)
    await changePerson()
    expect(bell()).toBe('Thông báo')
    await act(async () => router.push('/thong-bao'))
    await settle(100)
    expect(screen.queryByText('Tin 2')).toBeNull()
    await act(async () => { late(noticePages(() => before)({ url: 'http://x/' })); put(done()) })
    await settle()
    expect(screen.queryByText('Tin 2')).toBeNull()
    expect(bell()).toBe('Thông báo')
    await act(async () => theirs(noticePages(() => [notice(9)])({ url: 'http://x/' })))
    await settle()
    expect(row('Tin 9')).toBeOnTheScreen()
    expect(screen.queryByText('Tin 2')).toBeNull()
    expect(bell()).toBe('Thông báo, 1 chưa đọc')
  })
})
