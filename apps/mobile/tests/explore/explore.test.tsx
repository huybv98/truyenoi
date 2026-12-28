import { count, hold, json, on, pageOf, requests, stored, stories, story } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { listHref, PRESETS } from '@truyenoi/api/story-query'
import type { StorySummary } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { ScrollView } from 'react-native'
import { signOut } from '@/api/auth'
import { settle } from '../lists'
import { reduceMotion } from '../ui/motion'
import { answered, asked, button, field, open, params, press, pull, scroll, scrolls, shown, start, STORIES, top, type } from './screen'

it('mở /kham-pha?list=rank dùng đúng PRESETS; tab Truyện tranh và Truyện audio là hai preset', async () => {
  await open('/kham-pha?list=rank')
  expect(asked()).toEqual([{ sort: 'views', period: 'week' }])
  expect(button(PRESETS.rank.title)).toBeOnTheScreen()
  expect(button('Tuần').props.accessibilityState).toMatchObject({ selected: true })
  expect(shown()).toEqual([1, 2, 3])
  await screen.unmount()

  requests.length = 0
  await open('/truyen-tranh')
  expect(asked()).toEqual([{ type: 'comic' }])
  expect(button(PRESETS.comic.title)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('tab', { name: 'Truyện audio' }))
  await settle(100)
  expect(asked()).toEqual([{ type: 'comic' }, { type: 'audio' }])
  expect(button(PRESETS.audio.title)).toBeOnTheScreen()
})

describe('đường dẫn', () => {
  it.each([
    ['/kham-pha', {}, 'Khám phá', 0],
    [listHref('done'), { status: 'completed' }, 'Truyện hoàn thành', 1],
    // The address wins over the preset, and the title stays, as on the web.
    ['/kham-pha?list=comic&type=text', { type: 'text' }, 'Truyện tranh', 1],
    ['/kham-pha?genres=tien-hiep', { genres: 'tien-hiep' }, 'Tiên hiệp', 1],
    ['/kham-pha?genres=tien-hiep,kiem-hiep&sort=rating', { genres: 'tien-hiep,kiem-hiep', sort: 'rating' }, 'Khám phá', 2],
    ['/kham-pha?tag=trong-sinh', { tag: 'trong-sinh' }, 'Khám phá', 1],
    ['/kham-pha?author=Th%C3%A1i%20%C4%90%E1%BB%A9c', { author: 'Thái Đức' }, 'Thái Đức', 1],
    ['/kham-pha?q=ki%E1%BA%BFm+t%C3%A2m', { q: 'kiếm tâm' }, 'Khám phá', 0],
    ['/kham-pha?q=100%25%20y%C3%AAu', { q: '100% yêu' }, 'Khám phá', 0],
    ['/kham-pha?minChapters=100&translated=1&editorPick=1', { minChapters: '100', translated: '1', editorPick: '1' }, 'Khám phá', 3],
    // Rubbish is dropped, a repeated key counts once, and the page is ours to choose.
    ['/kham-pha?list=zzz&sort=abc&minChapters=500&maxChapters=50&page=3&pageSize=7&type=comic&type=text', { type: 'comic' }, 'Khám phá', 1],
  ])('%s', async (href, query, title, filters) => {
    await open(href)
    expect(asked()).toEqual([query])
    expect(button(title)).toBeOnTheScreen()
    expect(button(filters ? `Bộ lọc (${filters})` : 'Bộ lọc')).toBeOnTheScreen()
  })

  it('từ khóa của đường dẫn nằm sẵn trong ô tìm', async () => {
    await open('/kham-pha?q=ki%E1%BA%BFm')
    expect(field().props.value).toBe('kiếm')
  })

  it('đường dẫn khác tới cùng màn (mở từ ngoài app): theo đường dẫn mới', async () => {
    await open('/kham-pha?list=rank')
    await act(async () => router.navigate('/kham-pha?tag=trong-sinh'))
    await settle(100)
    expect(asked().at(-1)).toEqual({ tag: 'trong-sinh' })
    expect(button('Khám phá')).toBeOnTheScreen()
  })
})

describe('ô tìm', () => {
  it('gõ nhanh chỉ gửi một request sau 300 ms; phản hồi của chữ cũ không đè chữ mới', async () => {
    await open('/kham-pha')
    const waiting: Record<string, (all: StorySummary[]) => void> = {}
    on(STORIES, (req) => new Promise((resolve) => { waiting[params(req.url).q] = (all) => resolve(pageOf(all)(req)) }))
    for (const text of ['k', 'ki', 'kie', 'kiem']) {
      await type(text)
      await settle(100)
    }
    await settle(150)
    expect(asked()).toHaveLength(1)
    await settle(100)
    expect(asked().slice(1)).toEqual([{ q: 'kiem' }])

    await type(' kiem tam ')
    await settle(400)
    expect(asked().slice(1)).toEqual([{ q: 'kiem' }, { q: 'kiem tam' }])
    await act(async () => waiting['kiem tam']([story(7)]))
    await settle(100)
    expect(shown()).toEqual([7])
    await act(async () => waiting.kiem([story(8)]))
    await settle(100)
    expect(shown()).toEqual([7])
    expect(field().props.value).toBe(' kiem tam ')
  })

  it('đổi rồi về lại chữ cũ trong 300 ms: không gửi gì; rời màn khi chưa hết 300 ms: không gửi gì', async () => {
    await open('/')
    await act(async () => router.push('/kham-pha'))
    await settle(100)
    await type('k')
    await settle(100)
    await type('')
    await settle(500)
    expect(asked()).toHaveLength(1)
    await type('kiem')
    await act(async () => router.back())
    await settle(500)
    expect(asked()).toHaveLength(1)
  })

  it('giữ bộ lọc khi tìm, giữ từ khóa khi lọc; tên danh sách vẫn đó', async () => {
    await open(listHref('done'))
    await type('kiem')
    await settle(400)
    expect(asked().at(-1)).toEqual({ status: 'completed', q: 'kiem' })
    expect(button('Truyện hoàn thành')).toBeOnTheScreen()
    await press('Bỏ Hoàn thành')
    await settle(100)
    expect(asked().at(-1)).toEqual({ q: 'kiem' })
    expect(button('Khám phá')).toBeOnTheScreen()
  })
})

describe('trang sau', () => {
  it('cuộn gần cuối tải trang sau; truyện trùng giữa hai trang không lặp', async () => {
    // Story 20 moved down to page 2 while the person was reading page 1.
    await open('/kham-pha', [...stories(20), story(20), ...stories(4, 21)])
    expect(asked()).toHaveLength(1)
    expect(screen.queryByText(/Đã hiện hết/)).toBeNull()
    await scroll(1200)
    expect(asked()).toEqual([{}, { page: '2' }])
    await scroll(1600)
    expect(shown().filter((n) => n >= 19)).toEqual([19, 20, 21, 22, 23, 24])
    expect(top(24) - top(19)).toBe(500)
    expect(screen.getByText('Đã hiện hết 25 truyện')).toBeOnTheScreen()
    await scroll(1700)
    expect(asked()).toHaveLength(2)
  })

  it('trang sau theo page và hasMore của máy chủ: trang mất mục, cả trang không đọc được', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const all: object[] = stories(50)
    all[3] = { ...story(4), type: 'video' }
    for (let i = 20; i < 40; i++) all[i] = { id: i }
    await open('/kham-pha', all)
    expect(shown()).not.toContain(4)
    expect(shown()).toContain(5)
    await scroll(1200)
    // Page 2 brought nothing to show, so nothing on the screen moved: the next one must come by itself.
    expect(asked()).toEqual([{}, { page: '2' }, { page: '3' }])
    await scroll(2000)
    expect(shown()).toContain(50)
    warn.mockRestore()
  })

  it('cả trang đầu không đọc được mà còn trang sau: tự tải tiếp, không nói là không có truyện', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await open('/kham-pha', [...Array.from({ length: 20 }, (_, id) => ({ id })), ...stories(2)])
    await settle(100)
    expect(asked()).toEqual([{}, { page: '2' }])
    expect(shown()).toEqual([1, 2])
    warn.mockRestore()
  })

  it('đang tải trang sau: nói đang tải, cuộn thêm không gửi lần nữa', async () => {
    await open('/kham-pha', stories(60))
    const slow = hold(STORIES)
    await scroll(1200)
    expect(screen.getByText('Đang tải thêm…')).toBeOnTheScreen()
    await scroll(300)
    await scroll(1300)
    expect(asked()).toHaveLength(2)
    await act(async () => slow(json({ items: stories(20, 21), page: 2, pageSize: 20, total: 40, hasMore: false })))
    await settle(100)
    expect(screen.queryByText('Đang tải thêm…')).toBeNull()
  })

  it('đổi bộ lọc lúc trang sau đang tải: bỏ trang đó', async () => {
    await open(listHref('done'), stories(60))
    const slow = hold(STORIES)
    await scroll(1200)
    on(STORIES, pageOf([story(91)]))
    await press('Bỏ Hoàn thành')
    await settle(100)
    expect(shown()).toEqual([91])
    await act(async () => slow(json({ items: stories(20, 21), page: 2, pageSize: 20, total: 60, hasMore: true })))
    await settle(100)
    expect(shown()).toEqual([91])
    expect(screen.queryByText(/Không tải thêm được/)).toBeNull()
  })
})

describe('không có gì, lỗi', () => {
  it('không có kết quả: EmptySearch như web; lỗi trang 2 giữ trang 1 và có Thử lại', async () => {
    await open('/kham-pha?status=completed&genres=tien-hiep,kiem-hiep')
    await screen.unmount()
    requests.length = 0
    on(STORIES, (req) => {
      const { status, genres } = params(req.url)
      return pageOf(!status ? stories(4) : genres === 'kiem-hiep' ? stories(9) : genres === 'tien-hiep' ? stories(2) : [])(req)
    })
    await start('/kham-pha?status=completed&genres=tien-hiep,kiem-hiep')
    expect(screen.getByText('Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện.')).toBeOnTheScreen()
    // The best two of the three, best first.
    expect(screen.getAllByRole('button', { name: /^Bỏ .* · \d+ truyện$/ }).map((o) => o.props.accessibilityLabel)).toEqual(['Bỏ Tiên hiệp · 9 truyện', 'Bỏ Hoàn thành · 4 truyện'])
    await press('Bỏ Tiên hiệp · 9 truyện')
    await settle(100)
    expect(asked().at(-1)).toEqual({ status: 'completed', genres: 'kiem-hiep' })
    expect(shown()).toHaveLength(9)
    expect(screen.queryByText(/Không có truyện nào khớp/)).toBeNull()
    await screen.unmount()

    await open('/kham-pha', stories(30))
    on(STORIES, () => json({}, 400))
    await scroll(1200)
    expect(screen.getByText('Không tải thêm được.')).toBeOnTheScreen()
    expect(shown()).toContain(20)
    // Scrolling does not ask again by itself: that is the button's job.
    const before = count(STORIES)
    await scroll(200)
    await scroll(1200)
    expect(count(STORIES)).toBe(before)
    on(STORIES, pageOf(stories(30)))
    await press('Thử lại')
    await settle(100)
    expect(screen.queryByText('Không tải thêm được.')).toBeNull()
    expect(screen.getByText('Đã hiện hết 30 truyện')).toBeOnTheScreen()
  })

  it('trang sau hỏng: cuộn đi thật xa rồi quay lại cũng không tự hỏi lại, chỉ nút Thử lại hỏi', async () => {
    await open('/kham-pha', stories(200))
    await scroll(0)
    on(STORIES, () => json({}, 400))
    await scroll(2500)
    expect(screen.getByText('Không tải thêm được.')).toBeOnTheScreen()
    const before = count(STORIES)
    await scroll(0)
    await scroll(2500)
    expect(count(STORIES)).toBe(before)
  })

  it('chỉ có từ khóa: nói theo từ khóa và cho xóa; không lọc gì: Chưa có truyện nào', async () => {
    await open('/kham-pha?q=abc', [])
    expect(screen.getByText('Không tìm thấy truyện nào cho “abc”.')).toBeOnTheScreen()
    await press('Xóa từ khóa')
    await answered(300)
    expect(field().props.value).toBe('')
    expect(asked()).toEqual([{ q: 'abc' }, {}])
    expect(screen.getByText('Chưa có truyện nào.')).toBeOnTheScreen()
  })

  it('từ khóa mới khi danh sách đang trống: chưa có câu trả lời thì chưa nói không tìm thấy', async () => {
    await open('/kham-pha?q=abc', [])
    const slow = hold(STORIES)
    await type('kiem')
    await settle(400)
    expect(screen.queryByText(/Không tìm thấy/)).toBeNull()
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    await act(async () => slow(json({ items: [story(1)], page: 1, pageSize: 20, total: 1, hasMore: false })))
    await settle(100)
    expect(shown()).toEqual([1])
  })

  it('lần tải đầu: khung chờ, bộ lọc dùng được; lỗi: Thử lại, tải được thì hiện', async () => {
    await stored('minhan')
    const slow = hold(STORIES)
    await start('/truyen-tranh')
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    expect(button('Bộ lọc (1)')).toBeOnTheScreen()
    await act(async () => slow(json({}, 400)))
    await settle(100)
    expect(screen.queryByLabelText('Đang tải')).toBeNull()
    on(STORIES, pageOf(stories(2)))
    await press('Thử lại')
    await settle(100)
    expect(shown()).toEqual([1, 2])
    expect(screen.queryByRole('button', { name: /Thử lại|Đang kết nối/ })).toBeNull()
  })

  it('bộ lọc mới tải hỏng: báo lỗi, không để danh sách cũ như là kết quả, kể cả lúc thử lại', async () => {
    await open(listHref('done'))
    on(STORIES, () => json({}, 400))
    await press('Bỏ Hoàn thành')
    await settle(100)
    expect(shown()).toEqual([])
    const slow = hold(STORIES)
    await press('Thử lại')
    await settle(100)
    expect(shown()).toEqual([])
    expect(button('Đang kết nối')).toBeOnTheScreen()
    await act(async () => slow(json({ items: [story(6)], page: 1, pageSize: 20, total: 1, hasMore: false })))
    await settle(100)
    expect(shown()).toEqual([6])
  })
})

describe('lưới hay danh sách', () => {
  it('đổi lưới/danh sách được nhớ', async () => {
    await open('/truyen-tranh', stories(30))
    expect(button('Danh sách dọc').props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getAllByText(/^Tóm tắt/).length).toBeGreaterThan(0)
    await press('Dạng lưới')
    await settle(100)
    expect(button('Dạng lưới').props.accessibilityState).toMatchObject({ selected: true })
    expect(asked().filter((q) => !q.page)).toEqual([{ type: 'comic' }, { type: 'comic', pageSize: '24' }])
    expect(screen.queryByText(/^Tóm tắt/)).toBeNull()
    expect(shown()).toContain(1)

    // One choice for all lists, also those that are open already.
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện audio' }))
    await settle(100)
    expect(asked().filter((q) => !q.page).at(-1)).toEqual({ type: 'audio', pageSize: '24' })
    await press('Danh sách dọc')
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện tranh' }))
    await settle(100)
    expect(button('Danh sách dọc').props.accessibilityState).toMatchObject({ selected: true })
    await press('Dạng lưới')
    await settle(100)

    // A setting of the phone: the next person finds it as it was left.
    await act(async () => { await signOut() })
    await screen.unmount()
    await open('/kham-pha')
    expect(button('Dạng lưới').props.accessibilityState).toMatchObject({ selected: true })
    // The choice outlives this test too.
    await press('Danh sách dọc')
  })
})

describe('hai tab và bảng danh sách', () => {
  it('mỗi tab giữ bộ lọc của mình khi qua lại; chạm tab đang mở thì cuộn lên đầu', async () => {
    await open('/truyen-tranh', stories(60))
    await press('Bỏ Truyện tranh')
    await settle(100)
    await scroll(1500)
    const [before, places] = [asked().length, shown()]
    expect(places).not.toContain(1)
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện audio' }))
    await settle(100)
    expect(asked()).toHaveLength(before + 1)
    const toTop = scrolls()
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện tranh' }))
    await settle(100)
    expect(asked()).toHaveLength(before + 1)
    expect(shown()).toEqual(places)
    expect(button('Bộ lọc')).toBeOnTheScreen()
    expect(toTop()).toBe(0)
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện tranh' }))
    await settle(100)
    expect(toTop()).toBe(1)
    const animated = () => jest.mocked(ScrollView.prototype.scrollTo).mock.calls.at(-1)?.[0]
    expect(animated()).toMatchObject({ animated: true })

    await reduceMotion(true)
    await fireEvent.press(screen.getByRole('tab', { name: 'Truyện tranh' }))
    await settle(100)
    expect(toTop()).toBe(2)
    expect(animated()).toMatchObject({ animated: false })
  })

  it('chạm tên danh sách: chọn danh sách khác hay thể loại; quay lại thì danh sách trước còn nguyên', async () => {
    const app = await open('/truyen-tranh', stories(60))
    await scroll(3000)
    const places = shown()
    await press('Truyện tranh')
    const menu = within(screen.getByLabelText('Danh sách'))
    expect(menu.getAllByRole('link').map((link) => within(link).getByText(/./).children.join(''))).toEqual([
      'Truyện hot', 'Truyện hoàn thành', 'Mới cập nhật', 'Truyện dịch', 'Truyện tranh', 'Truyện audio', 'Tiên hiệp', 'Kiếm hiệp',
    ])
    await fireEvent.press(menu.getByRole('link', { name: 'Truyện tranh' }))
    await settle(100)
    expect(app.getPathnameWithParams()).toBe(listHref('comic'))
    // The same list once more, on a screen of its own: what is done there does not touch the one below.
    const before = asked().length
    await pull()
    await settle(100)
    expect(asked().slice(before)).toEqual([{ type: 'comic' }])
    await press('Truyện tranh')
    await fireEvent.press(screen.getByRole('link', { name: 'Kiếm hiệp' }))
    await settle(100)
    expect(app.getPathnameWithParams()).toBe('/kham-pha?genres=kiem-hiep')
    expect(screen.queryByLabelText('Danh sách')).toBeNull()
    await act(async () => router.back())
    await act(async () => router.back())
    await settle(100)
    expect(screen).toHavePathname('/truyen-tranh')
    expect(shown()).toEqual(places)
  })
})

describe('mở truyện', () => {
  it.each(['Danh sách dọc', 'Dạng lưới'])('%s: lọc Audio thì vào chế độ Nghe, bỏ lọc thì Đọc; quay lại vẫn đúng chỗ', async (layout) => {
    const app = await open('/truyen-audio', stories(60))
    await press(layout)
    await settle(100)
    const opens = async (n: number, href: string) => {
      const places = shown()
      await fireEvent.press(screen.getByRole('link', { name: new RegExp(`Truyện ${n}(?!\\d)`) }))
      expect(app.getPathnameWithParams()).toBe(href)
      await act(async () => router.back())
      // Longer than a double tap.
      await settle(600)
      expect(shown()).toEqual(places)
    }
    await scroll(1200)
    expect(shown()).not.toContain(1)
    await opens(18, '/truyen/truyen-18?mode=listen')
    await press('Bỏ Audio')
    await settle(100)
    // The list was sent to its top; the fake phone does not follow by itself.
    await scroll(0)
    await opens(2, '/truyen/truyen-2')
    // The choice outlives this test.
    await press('Danh sách dọc')
  })
})

describe('tải lại', () => {
  it('kéo xuống tải lại từ trang đầu, một lời gọi dù đã xem nhiều trang; hỏng thì giữ danh sách và báo', async () => {
    await open('/kham-pha', stories(60))
    await scroll(1200)
    await scroll(3000)
    expect(asked()).toHaveLength(3)
    await scroll(0)
    on(STORIES, pageOf(stories(60, 101)))
    await pull()
    await settle(100)
    expect(asked().slice(3)[0]).toEqual({})
    expect(asked().slice(3).filter((q) => !q.page)).toHaveLength(1)
    expect(shown()).toContain(101)
    on(STORIES, () => json({}, 400))
    await pull()
    await settle(100)
    expect(shown()).toContain(101)
    expect(screen.getByText('Không thực hiện được. Thử lại sau.')).toBeOnTheScreen()
  })

  it('kéo tải lại: thấy ngay trang đầu mới, không đợi các trang sau', async () => {
    await open('/kham-pha', stories(60))
    await scroll(1200)
    expect(asked()).toHaveLength(3)
    await scroll(0)
    on(STORIES, (req) => (params(req.url).page ? new Promise(() => {}) : pageOf(stories(60, 101))(req)))
    await pull()
    await settle(100)
    expect(shown()).toContain(101)
  })

  it('kéo tải lại hỏng: vẫn xem tiếp được trang sau', async () => {
    await open('/kham-pha', stories(60))
    // Pulling is a scroll too: it is then that the list says its end is near, and it says so only once.
    const slow = hold(STORIES)
    await pull()
    await scroll(0)
    await act(async () => slow(json({}, 400)))
    await settle(100)
    expect(screen.getByText('Không tải thêm được.')).toBeOnTheScreen()
    on(STORIES, pageOf(stories(60)))
    await press('Thử lại')
    await settle(100)
    await scroll(2500)
    expect(shown()).toContain(30)
  })
})
