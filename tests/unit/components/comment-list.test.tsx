import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CommentList } from '@/components/comments/CommentList'
import type { Comment, Paginated } from '@/lib/api/types'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/truyen/x/binh-luan' }))

const c = (id: string, body: string): Comment => ({ id, user: { id: 'u', name: 'An Binh', avatarUrl: null }, body, chapterN: null, likes: 0, likedByViewer: false, createdAt: new Date().toISOString(), replies: [] })
const page = (items: Comment[], hasMore: boolean): Paginated<Comment> => ({ items, page: 1, pageSize: 20, total: 40, hasMore })
const view = (initial: Paginated<Comment>, sort: 'new' | 'top') =>
  <CommentList slug="x" title="T" initial={initial} total={40} sort={sort} loggedIn now={new Date().toISOString()} />

afterEach(() => vi.unstubAllGlobals())

describe('CommentList.loadMore', () => {
  it('trang tải trễ của kiểu sắp xếp cũ không chen vào danh sách mới', async () => {
    let resolve!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { resolve = r })))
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
