import { AN, BINH, count, FEED, hold, json, offline, on, requests, story, unauthenticated } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { signOut } from '@/api/auth'
import { settle } from '../lists'
import { button, chapter, detail, FAILED, link, open, PAGE, press, serve, STORY, texts, type Own } from './screen'

const FOLLOW = '/api/v1/me/follows/mua-ha'
/** From the screen that is open, as a tap on a story does. */
const visit = async () => { await act(async () => router.push(PAGE as '/toi')); await settle(100); await settle(100) }
const follows = () => requests.map((r) => r.route).filter((route) => route.endsWith(FOLLOW)).map((route) => route.split(' ')[0])

describe('nút chính', () => {
  it.each<[string, Own, string, string, string]>([
    ['chưa đọc', {}, '', 'Đọc từ đầu', '/chuong/1'],
    ['đang đọc', { viewer: { readChapter: 7 } }, '', 'Đọc tiếp chương 7', '/chuong/7?tiep=1'],
    ['đang nghe', { hasAudio: true, viewer: { readChapter: 7, listenChapter: 4 } }, '?mode=listen', 'Nghe tiếp chương 4', '/nghe/4'],
    ['chưa nghe: chương đầu có audio', { hasAudio: true, firstAudioN: 2 }, '?mode=listen', 'Nghe từ đầu', '/nghe/2'],
    ['truyện không có audio thì không có chế độ nghe', { viewer: { readChapter: 7 } }, '?mode=listen', 'Đọc tiếp chương 7', '/chuong/7?tiep=1'],
    ['truyện tranh', { type: 'comic', hasAudio: true }, '?mode=listen', 'Đọc từ đầu', '/chuong/1'],
  ])('nút chính: Đọc từ đầu / Đọc tiếp chương N (kèm ?tiep=1) / Nghe tiếp chương N: %s', async (_, own, query, label, target) => {
    serve(own)
    const app = await open(PAGE + query)
    await fireEvent.press(link(label))
    expect(app.getPathnameWithParams()).toBe(PAGE + target)
  })

  it('truyện chưa có chương: nút chính không mở gì', async () => {
    serve({ chapterCount: 0, latestChapters: [] }, { chapters: [] })
    const app = await open()
    expect(link('Đọc từ đầu')).toBeDisabled()
    await fireEvent.press(link('Đọc từ đầu'))
    expect(app.getPathnameWithParams()).toBe(PAGE)
  })
})

describe('theo dõi', () => {
  it('theo dõi đổi ngay, lỗi thì trả lại và báo', async () => {
    serve()
    await open()
    const answer = hold(`PUT ${FOLLOW}`)
    await press('Theo dõi')
    expect(button('Bỏ theo dõi')).toBeOnTheScreen()
    await act(async () => answer(json({}, 500)))
    await settle()
    expect(button('Theo dõi')).toBeOnTheScreen()
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
  })

  it('thành công: báo, giữ trạng thái; trang chủ tải lại khi quay về', async () => {
    serve()
    await open('/')
    expect(count('GET /api/v1/home')).toBe(1)
    await visit()
    on(`PUT ${FOLLOW}`, () => { serve({ viewer: { following: true } }); return json({ following: true }) })
    await press('Theo dõi')
    await settle(100)
    expect(button('Bỏ theo dõi')).toBeOnTheScreen()
    expect(screen.getByText('Đã theo dõi truyện')).toBeOnTheScreen()
    // Not behind the open screen: only when it is shown again.
    expect(count('GET /api/v1/home')).toBe(1)
    on('GET /api/v1/home', () => json({ ...FEED, updated: [story(1)] }))
    await act(async () => router.back())
    await settle(100)
    expect(count('GET /api/v1/home')).toBe(2)
  })

  // No render between the taps: both see the same heart.
  it.each([['liền nhau', false], ['cách nhau một nhịp', true]])('hai lần chạm %s: đúng trạng thái của lần cuối, gửi lần lượt, không báo gì', async (_, rest) => {
    serve()
    await open()
    let following = false
    const answer = hold(`PUT ${FOLLOW}`)
    on(`DELETE ${FOLLOW}`, () => { following = false; return json({ following }) })
    on(STORY, () => json(detail({ viewer: { following } })))
    const heart = button('Theo dõi')
    await fireEvent.press(heart)
    if (rest) await settle()
    await fireEvent.press(heart)
    await settle()
    expect(button('Theo dõi')).toBeOnTheScreen()
    // The second waits for the first, or the server could end in the state of the first.
    expect(follows()).toEqual(['PUT'])
    following = true
    await act(async () => answer(json({ following })))
    await settle(100)
    expect(follows()).toEqual(['PUT', 'DELETE'])
    expect(button('Theo dõi')).toBeOnTheScreen()
    expect(texts(/theo dõi truyện|Không thực hiện/)).toEqual([])
  })

  it('lần chạm đầu lỗi, lần hai đang chờ: lần hai vẫn được gửi, trạng thái đúng, không báo gì', async () => {
    let following = true
    serve()
    on(STORY, () => json(detail({ viewer: { following } })))
    await open()
    const answer = hold(`DELETE ${FOLLOW}`)
    on(`PUT ${FOLLOW}`, () => { following = true; return json({ following }) })
    const heart = button('Bỏ theo dõi')
    await fireEvent.press(heart)
    await fireEvent.press(heart)
    await settle()
    expect(follows()).toEqual(['DELETE'])
    await act(async () => answer(json({}, 500)))
    await settle(100)
    expect(follows()).toEqual(['DELETE', 'PUT'])
    expect(button('Bỏ theo dõi')).toBeOnTheScreen()
    expect(texts(/theo dõi truyện|Không thực hiện/)).toEqual([])
  })

  it('đăng xuất khi lần chạm thứ hai còn chờ: nó không đi bằng phiên của người sau, không báo gì', async () => {
    serve()
    await open()
    const answer = hold(`PUT ${FOLLOW}`)
    on(`DELETE ${FOLLOW}`, () => json({ following: false }))
    const heart = button('Theo dõi')
    await fireEvent.press(heart)
    await fireEvent.press(heart)
    await settle()
    await act(() => signOut())
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await fireEvent.changeText(screen.getByLabelText('Email'), BINH.email)
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
    await press('Đăng nhập')
    await screen.findByText('Xin chào, Bình')
    // Only now does the first one end, which lets the next in line go.
    await act(async () => answer(json({ following: true })))
    await settle(100)
    expect(requests.filter((r) => r.route.endsWith(FOLLOW)).map((r) => [r.route.split(' ')[0], r.cookie])).toEqual([['PUT', expect.stringContaining(`=${AN.id}`)]])
    expect(texts(/theo dõi truyện|Không thực hiện/)).toEqual([])
  })

  it('rời màn khi đang gửi: không báo gì, trang chủ vẫn mới lại', async () => {
    serve()
    await open('/')
    await visit()
    const answer = hold(`PUT ${FOLLOW}`)
    await press('Theo dõi')
    await act(async () => router.back())
    await settle(100)
    const before = count('GET /api/v1/home')
    await act(async () => answer(json({ following: true })))
    await settle(100)
    expect(texts(/theo dõi truyện|Không thực hiện/)).toEqual([])
    await act(async () => router.push('/kham-pha'))
    await act(async () => router.back())
    await settle(100)
    expect(count('GET /api/v1/home')).toBe(before + 1)
  })

  it('phiên hết hạn: về Đăng nhập, không có thông báo lỗi', async () => {
    serve()
    await open()
    on(`PUT ${FOLLOW}`, unauthenticated)
    await press('Theo dõi')
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await settle(100)
    expect(screen.queryByText(FAILED)).toBeNull()
  })
})

describe('tab Thông tin', () => {
  it('số liệu, tác giả, thể loại, tag mở đúng danh sách', async () => {
    serve({ views: 2_100_000, rating: 4.46, ratingCount: 9, chapterCount: 120, author: { id: 'a', name: 'Lam An' }, tags: [{ slug: 'hai-huoc', name: 'hài hước' }], genres: [{ slug: 'ngon-tinh', name: 'Ngôn tình' }] })
    const app = await open('/')
    await visit()
    for (const [value, label] of [['2.1M', 'Lượt đọc'], ['4.5', 'Đánh giá'], ['120', 'Chương']]) {
      // The last one: "Chương" is also the name of the tab above.
      expect(within(screen.getAllByText(label).at(-1)!.parent!).getByText(value)).toBeOnTheScreen()
    }
    for (const [name, href] of [['Lam An', '/kham-pha?author=Lam An'], ['Ngôn tình', '/kham-pha?genres=ngon-tinh'], ['#hài hước', '/kham-pha?tag=hai-huoc']]) {
      await fireEvent.press(link(name))
      expect(decodeURIComponent(app.getPathnameWithParams()).replace('+', ' ')).toBe(href)
      await act(async () => router.back())
      await settle(600)
    }
  })

  it('không thể loại, không tag, không đánh giá, không banner, tên rất dài: vẫn đủ trang', async () => {
    const title = 'Một cái tên rất dài '.repeat(12).trim()
    serve({ title, genres: [], tags: [], rating: 0, ratingCount: 0, bannerUrl: null, commentCount: 0, chapterCount: 0, latestChapters: [], description: '' }, { chapters: [] })
    await open()
    // Not cut: the title is shown nowhere else.
    expect(screen.getByRole('header', { name: title }).props.numberOfLines).toBeUndefined()
    expect(screen.getByText('Chưa có')).toBeOnTheScreen()
    expect(screen.queryByText('Thể loại')).toBeNull()
    expect(screen.queryByText('Tag')).toBeNull()
    expect(screen.queryByText('Cùng tác giả, cùng thể loại')).toBeNull()
    expect(link('Bình luận (0)')).toBeOnTheScreen()
  })

  it('giới thiệu dài: 3 dòng, Xem thêm mở hết, Thu gọn gấp lại; ngắn thì không có nút', async () => {
    const description = 'Mùa hè cuối cấp. '.repeat(40).trim()
    serve({ description })
    await open()
    const shown = () => screen.getByText(description).props.numberOfLines as number | undefined
    const measure = (lines: number) => fireEvent(screen.getAllByText(description, { includeHiddenElements: true }).at(-1)!, 'textLayout', { nativeEvent: { lines: Array.from({ length: lines }, () => ({})) } })
    await measure(3)
    expect(screen.queryByRole('button', { name: /Xem thêm/ })).toBeNull()
    await measure(9)
    expect(shown()).toBe(3)
    await press('… Xem thêm')
    expect(shown()).toBeUndefined()
    await press('Thu gọn')
    expect(shown()).toBe(3)
  })

  it('Bình luận mở màn bình luận; truyện liên quan: cùng tác giả hay số chương và thể loại', async () => {
    serve({ commentCount: 1202, author: { id: 'a1', name: 'Lăng Vân' } })
    on(`${STORY}/related`, () => json([story(1), story(2, { author: { id: 'a2', name: 'Khác' } }), story(3, { author: { id: 'a2', name: 'Khác' }, genres: [] }), { slug: 'hỏng' }]))
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const app = await open()
    warn.mockRestore()
    expect(screen.getByRole('header', { name: 'Cùng tác giả, cùng thể loại' })).toBeOnTheScreen()
    expect(texts(/^(Cùng tác giả|10 chương.*)$/)).toEqual(['Cùng tác giả', '10 chương · Tiên hiệp', '10 chương'])
    await fireEvent.press(link('Bình luận (1202)'))
    expect(app.getPathnameWithParams()).toBe(`${PAGE}/binh-luan`)
  })

  it('không tải được truyện liên quan: phần đó không hiện, trang vẫn dùng được', async () => {
    serve()
    on(`${STORY}/related`, () => json({}, 400))
    await open()
    expect(screen.queryByText('Cùng tác giả, cùng thể loại')).toBeNull()
    expect(link('Đọc từ đầu')).toBeOnTheScreen()
  })
})

it('địa chỉ có ?tab=chapters mở tab Chương; đổi tab không chồng màn', async () => {
  serve({ latestChapters: [chapter(1)] })
  const app = await open(`${PAGE}?tab=chapters`)
  expect(screen.getByRole('button', { name: 'Chương', selected: true })).toBeOnTheScreen()
  await press('Thông tin')
  expect(screen.getByText('Lượt đọc')).toBeOnTheScreen()
  await press('Chương')
  expect(app.getPathnameWithParams()).toBe(`${PAGE}?tab=chapters`)
  expect(router.canGoBack()).toBe(false)
})

it('địa chỉ khác mang truyện khác tới màn đang mở: không còn gì của truyện trước', async () => {
  serve({ title: 'Truyện trước' })
  on('GET /api/v1/stories/khac', () => json({ ...detail(), slug: 'khac', title: 'Truyện sau' }))
  for (const part of ['related', 'reviews', 'chapters']) on(`GET /api/v1/stories/khac/${part}`, () => json({}, 400))
  await open(`${PAGE}?tab=chapters`)
  const search = () => screen.getByLabelText('Tìm chương')
  const change = async (slug: string) => { await act(async () => router.setParams({ slug })); await settle(100) }
  await change('khac')
  expect(screen.getByRole('header', { name: 'Truyện sau' })).toBeOnTheScreen()
  expect(screen.queryByText('Truyện trước')).toBeNull()
  // Back to the first one, which is loaded already, so no loading screen comes between.
  await fireEvent.changeText(search(), 'gì đó')
  await change('mua-ha')
  expect(screen.getByRole('header', { name: 'Truyện trước' })).toBeOnTheScreen()
  expect(search().props.value).toBe('')
})

it('mất mạng lúc đang xem: trang vẫn còn khi quay lại sau hơn một phút', async () => {
  serve({ title: 'Mùa Hạ' })
  await open()
  offline()
  await act(async () => router.push('/kham-pha'))
  jest.setSystemTime(Date.now() + 61_000)
  await act(async () => router.back())
  await settle(8000)
  expect(screen.getByRole('header', { name: 'Mùa Hạ' })).toBeOnTheScreen()
})
