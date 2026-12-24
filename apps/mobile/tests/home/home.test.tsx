import { count, FEED, hold, json, notices, offline, on, online, requests, stored } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { listHref } from '@truyenoi/api/story-query'
import { router } from 'expo-router'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { FlatList } from 'react-native'
import { appState, layOut, leaveApp, settle } from '../lists'
import home from '../../../../contracts/home.json'

const HOME = 'GET /api/v1/home'
const answer = (feed: object) => on(HOME, () => json({ ...FEED, ...feed }))

let app: RenderRouterResult
/** Opens the app on the home screen, tall enough to show all of it. */
async function open(feed: object = home) {
  await stored('minhan')
  answer(feed)
  app = await renderRouter('./app')
  await layOut(await screen.findByTestId('home'), { height: 5000, cell: 300 })
}
const titles = () => screen.queryAllByRole('header').map((title) => title.children.join(''))
/** One block of the home screen: its title and what stands below it. */
const block = (title: string) => within(screen.getByRole('header', { name: title }).parent!.parent!)
const pull = () => act(async () => { (screen.getByTestId('home').props.refreshControl as { props: { onRefresh(): void } }).props.onRefresh() })
const leaveAndReturn = async (after: number) => {
  await act(async () => router.push('/thong-bao'))
  jest.setSystemTime(Date.now() + after)
  await act(async () => router.back())
  await settle()
}

it('Trang chủ đúng thứ tự khối của web; khối rỗng không hiện tiêu đề', async () => {
  await open()
  const all = ['Đang đọc', 'BTV đề cử', 'Mới cập nhật', 'Bình luận mới', 'Tiểu thuyết mới', 'Truyện tranh mới', 'Truyện audio mới']
  expect(titles()).toEqual(all)
  // The two blocks without a title come first, in this order.
  const places = within(screen.getByTestId('home')).getAllByText(/^(132 chương|.* · 132 chương|Xếp hạng|Đang đọc)$/).map((text) => text.children.join(''))
  expect(places).toEqual(['Hành động · 132 chương', 'Xếp hạng', 'Đang đọc'])

  // The same screen with other data: only one block has something.
  answer({ updated: home.updated })
  await pull()
  await settle()
  expect(titles()).toEqual(['Mới cập nhật'])
  expect(screen.queryByLabelText('Truyện nổi bật')).toBeNull()
  expect(screen.getByRole('link', { name: 'Xếp hạng' })).toBeOnTheScreen()
})

it('một truyện sai schema trong khối: khối vẫn hiện các truyện còn lại', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  const [good, other] = home.editorPicks
  const [reading] = home.continueReading
  await open({ editorPicks: [{ ...other, title: 7 }, good], updated: [{ ...good, genres: null }], continueReading: [{ ...reading, readChapter: 'x' }, reading] })
  expect(block('BTV đề cử').getAllByRole('link', { name: /^(?!Xem tất cả)/ })).toHaveLength(1)
  expect(block('BTV đề cử').getByText(good.title)).toBeOnTheScreen()
  expect(block('Đang đọc').getAllByRole('progressbar')).toHaveLength(1)
  // All of its stories are bad: as good as empty.
  expect(titles()).toEqual(['Đang đọc', 'BTV đề cử'])
  warn.mockRestore()
})

describe('mỗi khối nói và dẫn tới đúng như web', () => {
  const opens = async (block: ReturnType<typeof within>, name: string | RegExp, href: string) => {
    await fireEvent.press(block.getAllByRole('link', { name })[0])
    expect(app.getPathnameWithParams()).toBe(href)
    await act(async () => router.back())
    // Longer than a double tap.
    await settle(600)
  }

  it('Đang đọc: chương đang đọc, tiến độ, mở lại đúng chỗ', async () => {
    await open()
    const reading = block('Đang đọc')
    const [first] = home.continueReading
    expect(reading.getByText('Đang đọc Ch.118')).toBeOnTheScreen()
    expect(reading.getByRole('progressbar', { name: `Tiến độ ${first.story.title}` }).props.accessibilityValue).toMatchObject({ now: 98 })
    expect(reading.queryByLabelText('Có audio')).toBeNull()
    await opens(reading, /Mùa Hạ Năm Ấy/, '/truyen/mua-ha-nam-ay/chuong/118?tiep=1')
    await opens(reading, 'Xem tất cả', '/tu-truyen')
  })

  it('các dải và lưới truyện', async () => {
    await open()
    expect(block('BTV đề cử').getByText('Tiểu thuyết · Tiên hiệp')).toBeOnTheScreen()
    expect(block('BTV đề cử').getByLabelText('Có audio')).toBeOnTheScreen()
    await opens(block('BTV đề cử'), /Kiếm Tâm Vấn Đạo/, '/truyen/kiem-tam-van-dao')
    await opens(block('Mới cập nhật'), /Huyết Kiếm Ca/, '/truyen/huyet-kiem-ca')
    expect(block('Tiểu thuyết mới').getByText(home.newNovels[1].summary)).toBeOnTheScreen()
    expect(block('Tiểu thuyết mới').getAllByLabelText('Có audio')).toHaveLength(1)
    // Everything in this one has audio, and opens ready to listen.
    expect(block('Truyện audio mới').queryByLabelText('Có audio')).toBeNull()
    await opens(block('Truyện audio mới'), /Huyết Kiếm Ca/, '/truyen/huyet-kiem-ca?mode=listen')
  })

  it('"Xem tất cả" mở đúng danh sách ở Khám phá', async () => {
    await open()
    await opens(block('BTV đề cử'), 'Xem tất cả', listHref('btv'))
    await opens(block('Mới cập nhật'), 'Xem tất cả', listHref('updated'))
    await opens(block('Tiểu thuyết mới'), 'Xem tất cả', listHref('novelNew'))
    await opens(block('Truyện tranh mới'), 'Xem tất cả', listHref('comicNew'))
    await opens(block('Truyện audio mới'), 'Xem tất cả', listHref('audioNew'))
  })

  it('truyện nổi bật, bình luận mới, bốn lối tắt', async () => {
    await open()
    const all = within(screen.getByTestId('home'))
    await opens(within(screen.getByLabelText('Truyện nổi bật')), 'Kiếm Tâm Vấn Đạo', '/truyen/kiem-tam-van-dao')
    const [comment] = home.recentComments
    expect(block('Bình luận mới').getByText(comment.body)).toBeOnTheScreen()
    expect(block('Bình luận mới').getByText('Chương 2')).toBeOnTheScreen()
    await opens(block('Bình luận mới'), /Bình luận mẫu/, '/truyen/mua-ha-nam-ay/binh-luan')
    await opens(all, 'Xếp hạng', listHref('rank'))
    await opens(all, 'Hoàn thành', listHref('done'))
    await opens(all, 'Truyện dịch', listHref('dich'))
  })

  it('Thể loại: mở bảng chọn, chọn một thể loại thì đóng bảng và mở Khám phá', async () => {
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Thể loại' }))
    await fireEvent.press(await screen.findByRole('link', { name: 'Tiên hiệp' }))
    expect(app.getPathnameWithParams()).toBe('/kham-pha?genres=tien-hiep')
    await act(async () => router.back())
    await settle()
    expect(screen.queryByRole('link', { name: 'Tiên hiệp' })).toBeNull()
  })

  it('bảng Thể loại không tải được: báo lỗi, Thử lại', async () => {
    on('GET /api/v1/genres', () => json({}, 400))
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Thể loại' }))
    const retry = await screen.findByRole('button', { name: 'Thử lại' })
    on('GET /api/v1/genres', () => json([{ slug: 'tien-hiep', name: 'Tiên hiệp' }]))
    await fireEvent.press(retry)
    await screen.findByRole('link', { name: 'Tiên hiệp' })
  })
})

describe('tải và tải lại', () => {
  it.each([
    ['tải xong', () => json(home), () => screen.findByRole('header', { name: 'Đang đọc' })],
    ['tải hỏng', () => json({}, 400), () => screen.findByRole('button', { name: 'Thử lại' })],
  ])('mở bảng Thể loại lúc trang chủ còn đang tải: %s thì bảng vẫn mở và chọn được', async (_, result, shown) => {
    await stored('minhan')
    const slow = hold(HOME)
    app = await renderRouter('./app')
    await fireEvent.press(await screen.findByRole('button', { name: 'Thể loại' }))
    await screen.findByRole('link', { name: 'Tiên hiệp' })
    await act(async () => slow(result()))
    await shown()
    await fireEvent.press(screen.getByRole('link', { name: 'Tiên hiệp' }))
    expect(app.getPathnameWithParams()).toBe('/kham-pha?genres=tien-hiep')
  })

  it('đang tải: khung chờ, lối tắt dùng được ngay; lỗi: Thử lại; tải được thì hiện', async () => {
    await stored('minhan')
    const slow = hold(HOME)
    await renderRouter('./app')
    await screen.findByText('Xin chào, Minh An')
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    expect(screen.getByRole('link', { name: 'Xếp hạng' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()

    await act(async () => slow(json({}, 400)))
    const retry = await screen.findByRole('button', { name: 'Thử lại' })
    expect(screen.queryByLabelText('Đang tải')).toBeNull()
    answer(home)
    await fireEvent.press(retry)
    await screen.findByRole('header', { name: 'Đang đọc' })
  })

  it('quay lại sau hơn 60 giây thì tải lại, sớm hơn thì không', async () => {
    await open()
    expect(count(HOME)).toBe(1)
    await leaveAndReturn(50_000)
    expect(count(HOME)).toBe(1)
    answer({ updated: home.updated })
    await leaveAndReturn(15_000)
    expect(count(HOME)).toBe(2)
    expect(titles()).toEqual(['Mới cập nhật'])
  })

  it('quay lại app: hơn 60 giây thì tải lại trang chủ, sớm hơn thì không; dữ liệu khác không tải lại', async () => {
    await open()
    await leaveApp(50_000)
    expect(count(HOME)).toBe(1)
    answer({ updated: home.updated })
    await leaveApp(15_000)
    expect(count(HOME)).toBe(2)
    expect(titles()).toEqual(['Mới cập nhật'])
    // Read for an hour, then put away until the next morning: leaving loads nothing.
    jest.setSystemTime(Date.now() + 3600_000)
    await appState('background')
    await settle()
    expect(count(HOME)).toBe(2)
    await leaveApp(9 * 3600_000)
    expect(count(HOME)).toBe(3)
    expect([count('GET /api/v1/genres'), count('GET /api/v1/me')]).toEqual([1, 1])
  })

  it.each(['/thong-bao', '/toi'])('quay lại app khi đang mở %s: trang chủ chưa tải, về tới nó mới tải', async (other) => {
    await open()
    await act(async () => router.navigate(other as '/toi'))
    await leaveApp(3600_000)
    expect(count(HOME)).toBe(1)
    await act(async () => router.back())
    await settle()
    expect(count(HOME)).toBe(2)
  })

  it('kéo xuống: tải lại trang chủ và số trên chuông', async () => {
    await open()
    const slow = hold(HOME)
    on('GET /api/v1/me/notifications', () => json(notices(3)))
    await pull()
    const spinning = () => (screen.getByTestId('home').props.refreshControl as { props: { refreshing: boolean } }).props.refreshing
    expect(spinning()).toBe(true)
    await act(async () => slow(json({ ...FEED, newComics: home.newComics })))
    await settle()
    expect(spinning()).toBe(false)
    expect(titles()).toEqual(['Truyện tranh mới'])
    expect(screen.getByRole('button', { name: 'Thông báo, 3 chưa đọc' })).toBeOnTheScreen()
  })

  it('tải lại bị lỗi: giữ nội dung cũ và báo bằng thông báo ngắn, mỗi lần một thông báo', async () => {
    await open()
    offline()
    await pull()
    // React Query's three more tries.
    await settle(8000)
    expect(screen.getAllByText('Không thực hiện được. Thử lại sau.')).toHaveLength(1)
    expect(titles()).toContain('BTV đề cử')
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()

    online()
    await settle(5000)
    expect(screen.queryByText('Không thực hiện được. Thử lại sau.')).toBeNull()
    await pull()
    await settle()
    expect(screen.queryByText('Không thực hiện được. Thử lại sau.')).toBeNull()
  })
})

it('chỉ dựng phần gần màn hình; khối ngoài tầm nhìn đứng yên', async () => {
  const stories = Array.from({ length: 12 }, (_, i) => ({ ...home.newNovels[0], id: `n${i}`, slug: `n${i}`, title: `Mới ${i}` }))
  await stored('minhan')
  answer({ ...home, newNovels: stories, newComics: stories, newAudio: stories })
  await renderRouter('./app')
  const list = await screen.findByTestId('home')
  expect(titles()).not.toContain('Truyện audio mới')

  // A phone shows less than three blocks of this height at once.
  await layOut(list, { height: 700, cell: 300 })
  const moves = jest.spyOn(FlatList.prototype, 'scrollToOffset')
  await settle(4500)
  expect(moves).toHaveBeenCalledTimes(1)
  // Of a rail, only the cards near the screen.
  await layOut(list, { height: 700, cell: 300, y: 2000 })
  expect(titles()).toContain('Truyện audio mới')
  expect(block('Truyện audio mới').queryByText('Mới 0')).toBeOnTheScreen()
  expect(block('Truyện audio mới').queryByText('Mới 11')).toBeNull()

  moves.mockClear()
  await settle(12_000)
  const width = (index: number) => (moves.mock.contexts[index] as FlatList).props.data?.length
  expect(new Set(moves.mock.contexts.map((_, index) => width(index)))).toEqual(new Set([12]))
  moves.mockRestore()
})

it('đăng xuất rồi: không còn lời gọi nào của người cũ', async () => {
  await open()
  await act(async () => router.navigate('/toi'))
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng xuất' }))
  await screen.findByRole('header', { name: 'Đăng nhập' })
  requests.length = 0
  await settle(120_000)
  // The auth client asks once more by itself, as nobody.
  expect(requests.filter((r) => r.cookie || r.route !== 'GET /api/auth/get-session')).toEqual([])
})
