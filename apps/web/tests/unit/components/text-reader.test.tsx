import { render, screen } from '@testing-library/react'
import type { Chapter, Comment } from '@truyenoi/api/types'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { TextReader } from '@/components/reader/TextReader'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => '/truyen/s/chuong/1' }))

const chapter: Extract<Chapter, { kind: 'text' }> = {
  kind: 'text', story: { slug: 's', title: 'Truyện', type: 'text', chapterCount: 1 }, n: 1, title: 'Mở đầu', prevN: null, nextN: null, commentCount: 1,
  paragraphs: ['Đoạn **đậm** đầu.', '> Một câu trích.'],
}
const comment: Comment = { id: 'c1', user: { id: 'u2', name: 'An', avatarUrl: null }, body: 'Lời bình luận', chapterN: 1, likes: 0, likedByViewer: false, createdAt: '2026-12-01T00:00:00.000Z', replies: [] }

beforeEach(() => {
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [comment], page: 1, pageSize: 20, total: 1, hasMore: false }), { status: 200 })))
})
afterEach(() => vi.unstubAllGlobals())

it('chữ và tên chương nằm trong khối không chọn được; bình luận cuối chương thì không', async () => {
  render(<TextReader slug="s" first={chapter} total={1} isLoggedIn account={null} />)
  for (const words of [screen.getByRole('heading', { name: 'Chương 1: Mở đầu' }), screen.getByText('đậm'), screen.getByText('Một câu trích.')]) expect(words.closest('.select-none')).not.toBeNull()
  expect((await screen.findByText('Lời bình luận')).closest('.select-none')).toBeNull()
  expect(screen.getByRole('textbox', { name: 'Viết bình luận' }).closest('.select-none')).toBeNull()
})
