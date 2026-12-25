import { BINH, FEED, count, hold, json, on, stories, unauthenticated } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { signOut } from '@/api/auth'
import { settle } from '../lists'
import { button, FAILED, link, open, PAGE, press, serve, STORY, texts } from '../story/screen'
import { accept, ALL, asked, back, bodies, comment, EMPTY, field, heading, LIST, listOf, many, refuse, row, SEND, sent, type, visit, write } from './screen'

const GENERIC = 'Không gửi được bình luận, vui lòng thử lại.'

describe('danh sách', () => {
  it('tên truyện, số bình luận của máy chủ, trả lời đứng dưới gốc, thời gian, chương', async () => {
    serve({ title: 'Mùa Hạ', commentCount: 99 })
    const createdAt = new Date(Date.now() - 60 * 3600_000).toISOString()
    on(LIST, listOf([comment(1, { chapterN: 5, createdAt, replies: [comment(11), comment(12)] }), comment(2)]))
    await open(ALL)
    expect(asked()).toEqual(['?sort=new&page=1'])
    expect(heading()).toBe('Bình luận (4)')
    expect(screen.getByText('Mùa Hạ')).toBeOnTheScreen()
    expect(bodies()).toEqual(['Lời 1', 'Lời 11', 'Lời 12', 'Lời 2'])
    expect(row('Lời 1').getByText('· 2 ngày')).toBeOnTheScreen()
    expect(row('Lời 1').getByText('Chương 5')).toBeOnTheScreen()
    expect(row('Lời 2').queryByText(/^Chương/)).toBeNull()
  })

  it('máy chủ bản cũ không gửi commentCount: đếm theo số bình luận gốc', async () => {
    serve()
    on(LIST, () => json({ items: [comment(1, { replies: [comment(11)] }), comment(2)], page: 1, pageSize: 20, total: 2, hasMore: false }))
    on(SEND, accept('m1'))
    await open(ALL)
    expect(heading()).toBe('Bình luận (2)')
    await write('một')
    expect(heading()).toBe('Bình luận (3)')
  })

  it('?chapter=N: chỉ chương đó; số chương hỏng thì là mọi bình luận', async () => {
    serve({ title: 'Mùa Hạ' })
    on(LIST, listOf([comment(1, { chapterN: 5 }), comment(2)]))
    await open(`${ALL}?chapter=5`)
    expect(asked()).toEqual(['?sort=new&page=1&chapter=5'])
    expect(heading()).toBe('Bình luận (1)')
    expect(screen.getByText('Mùa Hạ · Chương 5')).toBeOnTheScreen()
    await visit(`${ALL}?chapter=0`)
    expect(asked().at(-1)).toBe('?sort=new&page=1')
  })

  it('Nổi bật: xếp lại theo máy chủ, địa chỉ nhớ kiểu xếp, số ở đầu trang không nhấp nháy', async () => {
    serve()
    on(LIST, listOf([comment(1), comment(2, { likes: 9 })]))
    const app = await open(ALL)
    const answer = hold(LIST)
    await press('Nổi bật')
    // The old order must not stand under the new name.
    expect(bodies()).toEqual([])
    expect(heading()).toBe('Bình luận (2)')
    expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
    await act(async () => answer(listOf([comment(1), comment(2, { likes: 9 })])({ url: 'http://x/?sort=top' })))
    await settle(100)
    expect(asked().at(-1)).toBe('?sort=top&page=1')
    expect(bodies()).toEqual(['Lời 2', 'Lời 1'])
    expect(app.getPathnameWithParams()).toBe(`${ALL}?sort=top`)
    await press('Mới nhất')
    expect(bodies()).toEqual(['Lời 1', 'Lời 2'])
  })

  it('Xem thêm: nối trang sau, bình luận bị đẩy sang trang sau không hiện hai lần', async () => {
    serve()
    on(LIST, listOf(many(25)))
    await open(ALL)
    const ids = () => (screen.getByTestId('comments').props.data as { comment: { id: string } }[]).map((r) => r.comment.id)
    expect(ids()).toHaveLength(20)
    // Someone wrote one meanwhile, so number 20 is now also the first of page 2.
    on(LIST, listOf([comment(0), ...many(25)]))
    await press('Xem thêm bình luận')
    await settle(100)
    expect(ids()).toEqual(many(25).map((c) => c.id))
    expect(heading()).toBe('Bình luận (26)')
    expect(screen.queryByRole('button', { name: 'Xem thêm bình luận' })).toBeNull()
  })

  it('trang sau lỗi: giữ trang trước, Thử lại tải tiếp', async () => {
    serve()
    on(LIST, listOf(many(25)))
    await open(ALL)
    on(LIST, () => json({}, 400))
    await press('Xem thêm bình luận')
    await settle(100)
    expect(screen.getByText('Không tải được thêm bình luận.')).toBeOnTheScreen()
    expect(bodies()).toContain('Lời 1')
    on(LIST, listOf(many(25)))
    await press('Thử lại')
    await settle(100)
    expect(screen.getByTestId('comments').props.data).toHaveLength(25)
  })

  it('chưa có bình luận', async () => {
    serve()
    on(LIST, listOf([]))
    await open(ALL)
    expect(screen.getByText(EMPTY)).toBeOnTheScreen()
    expect(heading()).toBe('Bình luận (0)')
  })

  it('không tải được trang đầu: lỗi có Thử lại, không phải "chưa có"; vẫn viết được và thấy bình luận vừa viết', async () => {
    serve()
    on(LIST, () => json({}, 400))
    on(SEND, accept('m1'))
    await open(ALL)
    expect(screen.queryByText(EMPTY)).toBeNull()
    await write('vẫn gửi được')
    expect(bodies()).toEqual(['vẫn gửi được'])
    on(LIST, listOf([comment(1)]))
    await press('Thử lại')
    await settle(100)
    expect(bodies()).toEqual(['vẫn gửi được', 'Lời 1'])
  })

  it('truyện 18+ khi chưa bật: không xin bình luận nào', async () => {
    serve({ adult: true })
    await open(ALL)
    expect(count(LIST)).toBe(0)
    expect(screen.queryByPlaceholderText('Viết bình luận…')).toBeNull()
  })
})

describe('viết', () => {
  it('đang gửi thì khóa nút và chưa hiện gì; máy chủ nhận thì hiện trên cùng không tải lại, đếm thêm, báo', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open(ALL)
    expect(button('Gửi')).toBeDisabled()
    await type('   ')
    expect(button('Gửi')).toBeDisabled()
    const answer = hold(SEND)
    await write('  Hay quá  ')
    expect(sent()).toEqual([{ body: 'Hay quá' }])
    expect(button('Gửi')).toBeDisabled()
    expect(bodies()).toEqual(['Lời 1'])
    await act(async () => answer(accept('m1')({ body: { body: 'Hay quá' } })))
    await settle(100)
    expect(bodies()).toEqual(['Hay quá', 'Lời 1'])
    expect(heading()).toBe('Bình luận (2)')
    expect(field().props.value).toBe('')
    expect(screen.getByText('Đã đăng bình luận')).toBeOnTheScreen()
    expect(count(LIST)).toBe(1)
  })

  it('ở trang của một chương thì gửi kèm số chương', async () => {
    serve()
    on(LIST, listOf([]))
    on(SEND, accept('m1'))
    await open(`${ALL}?chapter=5`)
    await write('Hay')
    expect(sent()).toEqual([{ body: 'Hay', chapterN: 5 }])
    expect(bodies()).toEqual(['Hay'])
  })

  it.each([
    [403, 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026', 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026'],
    [400, 'Bạn vừa gửi nội dung này, hãy viết nội dung khác', 'Bạn vừa gửi nội dung này, hãy viết nội dung khác'],
    [429, 'Bạn thao tác quá nhanh', GENERIC],
    [500, 'hỏng', GENERIC],
  ])('máy chủ từ chối (%i): nói vì sao, giữ mọi chữ đã gõ, gửi lại được', async (status, message, shown) => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open(ALL)
    on(SEND, refuse(status, message))
    await write(' Xin chào ')
    expect(screen.getByText(shown)).toBeOnTheScreen()
    // One message, beside the box.
    expect(screen.queryByText(FAILED)).toBeNull()
    expect(field().props.value).toBe(' Xin chào ')
    expect(bodies()).toEqual(['Lời 1'])
    expect(heading()).toBe('Bình luận (1)')
    on(SEND, accept('m1'))
    await press('Gửi')
    expect(screen.queryByText(shown)).toBeNull()
    expect(bodies()).toEqual(['Xin chào', 'Lời 1'])
  })

  it('chữ gõ thêm trong lúc đang gửi không mất', async () => {
    serve()
    on(LIST, listOf([]))
    await open(ALL)
    const answer = hold(SEND)
    await write('một')
    await type('một hai')
    await act(async () => answer(accept('m1')({ body: { body: 'một' } })))
    await settle(100)
    expect(field().props.value).toBe('một hai')
  })

  it('tối đa 2000 ký tự, gần hết thì đếm', async () => {
    serve()
    on(LIST, listOf([]))
    await open(ALL)
    expect(field().props.maxLength).toBe(2000)
    await type('x'.repeat(1800))
    expect(screen.queryByText('1800/2000')).toBeNull()
    await type('x'.repeat(1801))
    expect(screen.getByText('1801/2000')).toBeOnTheScreen()
  })

  it('trả lời: nhắc đang trả lời ai, đứng cuối nhánh; trả lời một trả lời cũng vào cùng gốc', async () => {
    serve()
    on(LIST, listOf([comment(1, { replies: [comment(11)] }), comment(2)]))
    await open(ALL)
    const reply = async (to: string) => { await fireEvent.press(row(to).getByRole('button', { name: 'Trả lời' })); await settle() }
    await reply('Lời 2')
    expect(screen.getByText(/^Đang trả lời/)).toHaveTextContent('Đang trả lời Người 2')
    await press('Hủy trả lời')
    expect(screen.queryByText(/^Đang trả lời/)).toBeNull()

    await reply('Lời 1')
    on(SEND, accept('m1'))
    await write('đồng ý')
    expect(sent()).toEqual([{ body: 'đồng ý', parentId: 'c1' }])
    expect(bodies()).toEqual(['Lời 1', 'Lời 11', 'đồng ý', 'Lời 2'])
    expect(screen.queryByText(/^Đang trả lời/)).toBeNull()

    await reply('Lời 11')
    on(SEND, accept('m2'))
    await write('thêm nữa')
    expect(sent()[1]).toEqual({ body: 'thêm nữa', parentId: 'c11' })
    expect(bodies()).toEqual(['Lời 1', 'Lời 11', 'đồng ý', 'thêm nữa', 'Lời 2'])
    expect(heading()).toBe('Bình luận (5)')
    // A comment that was just written has replies too.
    on(SEND, accept('m3'))
    await write('gốc mới')
    await reply('gốc mới')
    on(SEND, accept('m4'))
    await write('dưới gốc mới')
    expect(bodies().slice(0, 2)).toEqual(['gốc mới', 'dưới gốc mới'])
  })

  it('link từ ngoài đổi chương ngay trên màn đang mở: chữ và lựa chọn trả lời không đi theo', async () => {
    serve()
    on(LIST, listOf([comment(5, { chapterN: 5 }), comment(6, { chapterN: 6 })]))
    const app = await open(`${ALL}?chapter=5`)
    await press('Trả lời')
    await type('về chương 5')
    await act(async () => router.setParams({ chapter: '6' }))
    await settle(100)
    expect(app.getPathnameWithParams()).toBe(`${ALL}?chapter=6`)
    expect(bodies()).toEqual(['Lời 6'])
    expect(field().props.value).toBe('')
    expect(screen.queryByText(/^Đang trả lời/)).toBeNull()
  })

  it('trả lời lỗi: giữ chữ và vẫn đang trả lời người đó', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open(ALL)
    await press('Trả lời')
    on(SEND, refuse(500, 'hỏng'))
    await write('đồng ý')
    expect(field().props.value).toBe('đồng ý')
    expect(screen.getByText(/^Đang trả lời/)).toBeOnTheScreen()
  })

  it('chọn trả lời người khác trong lúc đang gửi: lựa chọn đó còn', async () => {
    serve()
    on(LIST, listOf([comment(1), comment(2)]))
    await open(ALL)
    const answer = hold(SEND)
    await write('một')
    await fireEvent.press(row('Lời 2').getByRole('button', { name: 'Trả lời' }))
    await act(async () => answer(accept('m1')({ body: { body: 'một' } })))
    await settle(100)
    expect(screen.getByText(/^Đang trả lời/)).toHaveTextContent('Đang trả lời Người 2')
  })

  it('rời màn khi đang gửi: xong thì có trong danh sách khi mở lại; lỗi thì có thông báo', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open()
    await visit(ALL)
    let answer = hold(SEND)
    await write('một')
    await back()
    await act(async () => answer(accept('m1')({ body: { body: 'một' } })))
    await settle(100)
    await visit(ALL)
    expect(bodies()).toEqual(['một', 'Lời 1'])
    // Within the minute the list itself was not loaded again.
    expect(count(LIST)).toBe(1)

    answer = hold(SEND)
    await write('hai')
    await back()
    expect(screen.queryByText(GENERIC)).toBeNull()
    await act(async () => answer(json({}, 500)))
    await settle(100)
    expect(screen.getByText(GENERIC)).toBeOnTheScreen()
  })

  it('đăng xuất khi đang gửi: không báo gì cho người sau', async () => {
    serve()
    on(LIST, listOf([]))
    await open(ALL)
    const answer = hold(SEND)
    await write('của An')
    await act(() => signOut())
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await fireEvent.changeText(screen.getByLabelText('Email'), BINH.email)
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
    await press('Đăng nhập')
    await screen.findByText('Xin chào, Bình')
    await act(async () => answer(json({}, 500)))
    await settle(100)
    expect(texts(/Không gửi được|Đã đăng|Không thực hiện/)).toEqual([])
    await visit(ALL)
    expect(bodies()).toEqual([])
    expect(field().props.value).toBe('')
  })

  it('phiên hết hạn: về Đăng nhập, không có thông báo', async () => {
    serve()
    on(LIST, listOf([]))
    await open(ALL)
    on(SEND, unauthenticated)
    await write('một')
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await settle(100)
    expect(texts(/Không gửi được|Không thực hiện/)).toEqual([])
  })

  it('số ở trang truyện và "Bình luận mới" ở trang chủ mới lại khi được xem, không tải sau lưng', async () => {
    serve({ commentCount: 1 })
    on(LIST, listOf([comment(1)]))
    on('GET /api/v1/home', () => json({ ...FEED, updated: stories(1) }))
    await open('/')
    await visit(PAGE)
    await fireEvent.press(link('Bình luận (1)'))
    await settle(100)
    on(SEND, () => { serve({ commentCount: 2 }); return accept('m1')({ body: { body: 'một' } }) })
    await write('một')
    expect([count(STORY), count('GET /api/v1/home')]).toEqual([1, 1])
    await back()
    expect(link('Bình luận (2)')).toBeOnTheScreen()
    await back()
    expect(count('GET /api/v1/home')).toBe(2)
  })
})
