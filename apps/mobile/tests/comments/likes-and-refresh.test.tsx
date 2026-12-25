import { count, hold, json, on, requests, unauthenticated } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { leaveApp, settle } from '../lists'
import { button, FAILED, open, press, serve } from '../story/screen'
import { accept, ALL, back, bodies, comment, heading, LIST, listOf, many, ME, row, SEND, visit, write } from './screen'

describe('thích', () => {
  const LIKE = '/api/v1/comments/c1/like'
  const likes = () => requests.filter((r) => r.route.endsWith(LIKE)).map((r) => r.route.split(' ')[0])

  it('đổi ngay, rồi theo số của máy chủ; bỏ thích cũng vậy', async () => {
    serve()
    on(LIST, listOf([comment(1, { likes: 3 })]))
    await open(ALL)
    expect(button('Thích (3)')).not.toBeSelected()
    const answer = hold(`PUT ${LIKE}`)
    await press('Thích (3)')
    expect(button('Thích (4)')).toBeSelected()
    // Until the answer is there, another tap does nothing, as on the web.
    await press('Thích (4)')
    // Others liked it too meanwhile.
    await act(async () => answer(json({ likes: 7, likedByViewer: true })))
    await settle(100)
    expect(button('Thích (7)')).toBeSelected()
    on(`DELETE ${LIKE}`, () => json({ likes: 6, likedByViewer: false }))
    await press('Thích (7)')
    await settle(100)
    expect(button('Thích (6)')).not.toBeSelected()
    expect(likes()).toEqual(['PUT', 'DELETE'])
    expect(screen.queryByText(FAILED)).toBeNull()
  })

  it('lỗi thì trả lại và báo', async () => {
    serve()
    on(LIST, listOf([comment(1, { likes: 3, likedByViewer: true })]))
    await open(ALL)
    on(`DELETE ${LIKE}`, () => json({}, 500))
    await press('Thích (3)')
    await settle(100)
    expect(button('Thích (3)')).toBeSelected()
    expect(screen.getAllByText(FAILED)).toHaveLength(1)
  })

  it('thích một trả lời; còn nguyên khi đổi kiểu xếp và khi mở lại màn', async () => {
    const list = [comment(1, { replies: [comment(11, { likes: 2 })] })]
    serve()
    on(LIST, listOf(list))
    await open()
    await visit(ALL)
    await press('Nổi bật')
    on('PUT /api/v1/comments/c11/like', () => json({ likes: 3, likedByViewer: true }))
    await press('Thích (2)')
    await press('Mới nhất')
    expect(button('Thích (3)')).toBeSelected()
    await back()
    await visit(ALL)
    expect(button('Thích (3)')).toBeSelected()
  })

  it('phiên hết hạn: không có thông báo lỗi', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open(ALL)
    on(`PUT ${LIKE}`, unauthenticated)
    await press('Thích (0)')
    await screen.findByRole('header', { name: 'Đăng nhập' })
    await settle(100)
    expect(screen.queryByText(FAILED)).toBeNull()
  })
})

describe('tải lại không làm mất và không nhân đôi', () => {
  const LIKE = 'PUT /api/v1/comments/c1/like'
  const mine = (id: string, body: string) => comment(0, { id, user: ME, body })

  it('câu trả lời cũ tới sau khi viết và thích: cả hai còn nguyên', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    on(SEND, accept('m1'))
    on(LIKE, () => json({ likes: 1, likedByViewer: true }))
    await open(ALL)
    const answer = hold(LIST)
    await leaveApp(61_000)
    expect(count(LIST)).toBe(2)
    await write('vừa viết')
    await fireEvent.press(row('Lời 1').getByRole('button', { name: 'Thích (0)' }))
    await settle()
    // Read by the server before both.
    await act(async () => answer(listOf([comment(1)])({ url: 'http://x/' })))
    await settle(100)
    expect(bodies()).toEqual(['vừa viết', 'Lời 1'])
    expect(button('Thích (1)')).toBeSelected()
    expect(heading()).toBe('Bình luận (2)')
  })

  it('danh sách xin trước khi máy chủ trả lời nhưng đã có bình luận đó: không đếm hai lần', async () => {
    serve()
    on(LIST, listOf([comment(1)]))
    await open(ALL)
    const posted = hold(SEND)
    await write('vừa viết')
    on(LIST, listOf([mine('m1', 'vừa viết'), comment(1)]))
    await leaveApp(61_000)
    await act(async () => posted(accept('m1')({ body: { body: 'vừa viết' } })))
    await settle(100)
    expect(bodies()).toEqual(['vừa viết', 'Lời 1'])
    expect(heading()).toBe('Bình luận (2)')
  })

  it('trang sau tới sau khi viết và thích: cả hai còn nguyên', async () => {
    serve()
    on(LIST, listOf(many(21)))
    on(SEND, accept('m1'))
    on(LIKE, () => json({ likes: 1, likedByViewer: true }))
    await open(ALL)
    const answer = hold(LIST)
    await press('Xem thêm bình luận')
    await write('vừa viết')
    await fireEvent.press(row('Lời 1').getByRole('button', { name: /^Thích/ }))
    await settle()
    await act(async () => answer(listOf(many(21))({ url: 'http://x/?page=2' })))
    await settle(100)
    expect(bodies().slice(0, 2)).toEqual(['vừa viết', 'Lời 1'])
    expect(row('Lời 1').getByRole('button', { name: 'Thích (1)' })).toBeSelected()
    expect(screen.getByTestId('comments').props.data).toHaveLength(22)
  })

  it('bản mới của máy chủ đã có nó: hiện một lần, đếm theo máy chủ; lượt thích theo máy chủ', async () => {
    serve()
    on(LIST, listOf([comment(1, { replies: [comment(11)] })]))
    on(SEND, accept('m1'))
    on(LIKE, () => json({ likes: 1, likedByViewer: true }))
    await open(ALL)
    await write('vừa viết')
    await fireEvent.press(row('Lời 1').getByRole('button', { name: 'Trả lời' }))
    on(SEND, accept('m2'))
    await write('vừa trả lời')
    await fireEvent.press(row('Lời 1').getByRole('button', { name: /^Thích/ }))
    await settle()
    on(LIST, listOf([comment(3), mine('m1', 'vừa viết'), comment(1, { likes: 5, replies: [comment(11), mine('m2', 'vừa trả lời')] })]))
    await leaveApp(61_000)
    await settle(100)
    expect(bodies()).toEqual(['Lời 3', 'vừa viết', 'Lời 1', 'Lời 11', 'vừa trả lời'])
    expect(heading()).toBe('Bình luận (5)')
    expect(row('Lời 1').getByRole('button', { name: 'Thích (5)' })).not.toBeSelected()
  })

  it('Nổi bật: bình luận mới chưa có lượt thích nào vẫn đứng đó sau khi tải lại', async () => {
    const old = Array.from({ length: 25 }, (_, i) => comment(i + 1, { likes: 100 - i }))
    serve()
    on(LIST, listOf(old))
    on(SEND, () => { on(LIST, listOf([mine('m1', 'vừa viết'), ...old])); return accept('m1')({ body: { body: 'vừa viết' } }) })
    await open(`${ALL}?sort=top`)
    await write('vừa viết')
    await leaveApp(61_000)
    await settle(100)
    expect(bodies()[0]).toBe('vừa viết')
    // Not once more: the server has counted it.
    expect(heading()).toBe('Bình luận (26)')
    // On the server's page 2, which moves it to its place there.
    await press('Xem thêm bình luận')
    await settle(100)
    const ids = (screen.getByTestId('comments').props.data as { comment: { id: string } }[]).map((r) => r.comment.id)
    expect(ids).toEqual([...old.map((c) => c.id), 'm1'])
  })

  it('bình luận vừa viết chưa có trong trang đã tải: tuổi vẫn tính tới lần tải mới nhất, lượt thích của mình vẫn còn', async () => {
    const old = Array.from({ length: 25 }, (_, i) => comment(i + 1, { likes: 100 - i }))
    serve()
    on(LIST, listOf(old))
    on(SEND, accept('m1'))
    on('PUT /api/v1/comments/m1/like', () => json({ likes: 1, likedByViewer: true }))
    await open(`${ALL}?sort=top`)
    await write('vừa viết')
    await fireEvent.press(row('vừa viết').getByRole('button', { name: 'Thích (0)' }))
    await settle()
    expect(row('vừa viết').getByText('· 0 phút')).toBeOnTheScreen()
    await leaveApp(3 * 3600_000)
    await settle(100)
    expect(count(LIST)).toBe(2)
    expect(row('vừa viết').getByText('· 3 giờ')).toBeOnTheScreen()
    expect(row('vừa viết').getByRole('button', { name: 'Thích (1)' })).toBeSelected()
  })

  it('bình luận viết ở chương 5 có ở danh sách của truyện, không có ở chương 6', async () => {
    serve()
    on(LIST, listOf([comment(1), comment(5, { chapterN: 5 }), comment(6, { chapterN: 6 })]))
    on(SEND, accept('m1'))
    await open(ALL)
    await visit(`${ALL}?chapter=5`)
    await write('về chương 5')
    await visit(`${ALL}?chapter=6`)
    expect(bodies()).toEqual(['Lời 6'])
    await back()
    await back()
    expect(bodies()).toEqual(['về chương 5', 'Lời 1', 'Lời 5', 'Lời 6'])
  })
})
