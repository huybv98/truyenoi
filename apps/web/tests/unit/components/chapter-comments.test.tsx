import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChapterComments } from '@/components/reader/ChapterComments'
import type { Comment } from '@truyenoi/api/types'

const nav = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav }))

const c = (id: string, body: string): Comment => ({ id, user: { id: 'u', name: 'An Bình', avatarUrl: null }, body, chapterN: 7, likes: 0, likedByViewer: false, createdAt: new Date().toISOString(), replies: [] })
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => { vi.unstubAllGlobals(); nav.push.mockReset() })

function stub(items: Comment[]) {
  const calls: { url: string; init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    if (init?.method === 'POST') return ok(c('new', JSON.parse(String(init.body)).body), 201)
    return ok({ items, page: 1, pageSize: 20, total: items.length, hasMore: false })
  }))
  return calls
}

it('hiện 3 bình luận mới nhất của chương và link xem tất cả', async () => {
  const calls = stub([c('1', 'một'), c('2', 'hai'), c('3', 'ba'), c('4', 'bốn')])
  render(<ChapterComments slug="kt" n={7} count={9} loggedIn />)
  expect(await screen.findByText('một')).toBeInTheDocument()
  expect(screen.getByText('ba')).toBeInTheDocument()
  expect(screen.queryByText('bốn')).not.toBeInTheDocument()
  expect(calls[0].url).toBe('/api/v1/stories/kt/comments?chapter=7&sort=new')
  expect(screen.getByRole('link', { name: 'Xem tất cả 9 bình luận' })).toHaveAttribute('href', '/truyen/kt/binh-luan?chapter=7')
})

it('ít hơn hoặc bằng 3 bình luận thì không có link xem tất cả', async () => {
  stub([c('1', 'một')])
  render(<ChapterComments slug="kt" n={7} count={1} loggedIn />)
  await screen.findByText('một')
  expect(screen.queryByRole('link', { name: /Xem tất cả/ })).not.toBeInTheDocument()
})

it('viết bình luận gửi kèm số chương và hiện lên đầu', async () => {
  const calls = stub([c('1', 'một')])
  render(<ChapterComments slug="kt" n={7} count={1} loggedIn />)
  await screen.findByText('một')
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết bình luận' }), { target: { value: 'hay quá' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(await screen.findByText('hay quá')).toBeInTheDocument()
  const post = calls.find((x) => x.init?.method === 'POST')!
  expect(post.url).toBe('/api/v1/stories/kt/comments')
  expect(JSON.parse(String(post.init!.body))).toEqual({ body: 'hay quá', chapterN: 7 })
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Viết bình luận' })).toHaveValue(''))
})

it('lỗi 400 hiện đúng thông báo của máy chủ', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => init?.method === 'POST'
    ? ok({ error: { code: 'VALIDATION_ERROR', message: 'Nội dung có quá nhiều đường link (tối đa 2)' } }, 400)
    : ok({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false })))
  render(<ChapterComments slug="kt" n={7} count={0} loggedIn />)
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết bình luận' }), { target: { value: 'x' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(await screen.findByText('Nội dung có quá nhiều đường link (tối đa 2)')).toBeInTheDocument()
})

it('tải lỗi thì nói là không tải được, không nói chưa có bình luận; Thử lại tải lại', async () => {
  let fails = 1
  vi.stubGlobal('fetch', vi.fn(async () => (fails-- > 0 ? ok({ error: { code: 'INTERNAL', message: 'x' } }, 500) : ok({ items: [c('1', 'một')], page: 1, pageSize: 20, total: 1, hasMore: false }))))
  render(<ChapterComments slug="kt" n={7} count={1} loggedIn />)
  expect(await screen.findByText('Không tải được bình luận.')).toBeInTheDocument()
  expect(screen.queryByText('Chưa có bình luận nào cho chương này.')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('một')).toBeInTheDocument()
  expect(screen.queryByText('Không tải được bình luận.')).not.toBeInTheDocument()
})
it('tải lỗi rồi vẫn gửi được: bình luận mới hiện, lời báo lỗi còn', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => (init?.method === 'POST' ? ok(c('new', 'hay quá'), 201) : ok({ error: { code: 'INTERNAL', message: 'x' } }, 500))))
  render(<ChapterComments slug="kt" n={7} count={1} loggedIn />)
  await screen.findByText('Không tải được bình luận.')
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết bình luận' }), { target: { value: 'hay quá' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(await screen.findByText('hay quá')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
})
