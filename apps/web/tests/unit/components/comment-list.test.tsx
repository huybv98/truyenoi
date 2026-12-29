import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CommentList } from '@/components/comments/CommentList'
import type { Comment, Paginated } from '@truyenoi/api/types'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/truyen/x/binh-luan' }))

const c = (id: string, body: string): Comment => ({ id, user: { id: 'u', name: 'An Binh', avatarUrl: null }, body, chapterN: null, likes: 0, likedByViewer: false, createdAt: new Date().toISOString(), replies: [] })
const page = (items: Comment[], hasMore: boolean): Paginated<Comment> => ({ items, page: 1, pageSize: 20, total: 40, hasMore })
const view = (initial: Paginated<Comment>, sort: 'new' | 'top') =>
  <CommentList slug="x" title="T" initial={initial} total={40} sort={sort} viewerId="toi" now={new Date().toISOString()} />

afterEach(() => vi.unstubAllGlobals())

describe('CommentList.loadMore', () => {
  it('trang tải trễ của kiểu sắp xếp cũ không chen vào danh sách mới', async () => {
    let resolve!: (r: Response) => void
    // Like real fetch: an aborted request rejects instead of staying pending.
    vi.stubGlobal('fetch', vi.fn((_u: string, init?: RequestInit) => new Promise<Response>((r, rej) => {
      resolve = r
      init?.signal?.addEventListener('abort', () => rej(new DOMException('Aborted', 'AbortError')))
    })))
    const { rerender } = render(view(page([c('a1', 'cũ một')], true), 'new'))
    fireEvent.click(screen.getByRole('button', { name: 'Xem thêm bình luận' }))
    rerender(view(page([c('b1', 'mới một')], false), 'top'))
    await act(async () => {
      resolve(new Response(JSON.stringify({ ...page([c('a2', 'cũ hai')], false), page: 2 }), { status: 200 }))
    })
    expect(screen.getByText('mới một')).toBeInTheDocument()
    expect(screen.queryByText('cũ hai')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đang tải…' })).not.toBeInTheDocument()
  })
})

describe('CommentList.report', () => {
  it('bấm Báo cáo hai lần khi đang gửi chỉ gửi một yêu cầu', async () => {
    let resolve!: (r: Response) => void
    const fetchFn = vi.fn(() => new Promise<Response>((r) => { resolve = r }))
    vi.stubGlobal('fetch', fetchFn)
    render(view(page([c('a1', 'một')], false), 'new'))
    const btn = screen.getByRole('button', { name: 'Báo cáo' })
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    await act(async () => { resolve(new Response(null, { status: 204 })) })
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi báo cáo')
    fireEvent.click(btn)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })
})

describe('CommentList.submit', () => {
  it('bị khóa bình luận (403) thì hiện đúng lời của máy chủ', async () => {
    const message = 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026'
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message } }), { status: 403 })))
    render(view(page([c('a1', 'một')], false), 'new'))
    fireEvent.change(screen.getByLabelText('Viết bình luận'), { target: { value: 'Xin chào' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Gửi' })) })
    expect(screen.getByText(message)).toBeInTheDocument()
  })
})

describe('CommentList.submit', () => {
  it('bị chặn vì spam (400) thì hiện đúng lý do của máy chủ', async () => {
    const msg = 'Bạn vừa gửi nội dung này, hãy viết nội dung khác'
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: msg, fields: { body: msg } } }), { status: 400 })))
    render(view(page([], false), 'new'))
    fireEvent.change(screen.getByRole('textbox', { name: 'Viết bình luận' }), { target: { value: 'lặp' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Gửi' })) })
    expect(await screen.findByText(msg)).toBeInTheDocument()
  })
})
