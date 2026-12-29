import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { STORY_REPORT_REASONS, USER_REPORT_REASONS } from '@truyenoi/api/content-report'
import { ApiClientError } from '@truyenoi/api/client'
import type { Comment, Review, StoryDetail } from '@truyenoi/api/types'
import { CommentList } from '@/components/comments/CommentList'
import { ReviewList } from '@/components/reviews/ReviewList'
import { InfoTab } from '@/components/story-page/InfoTab'

const apiFetch = vi.fn()
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav, usePathname: () => '/truyen/x', useSearchParams: () => new URLSearchParams() }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => apiFetch(...a) }))
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
beforeEach(() => { nav.push.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const NOW = '2026-12-29T08:00:00.000Z'
const viewer = { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false }
const story = (v: StoryDetail['viewer']): StoryDetail => ({
  id: 's1', slug: 'x', title: 'Truyện thử', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Tác Giả' }, genres: [],
  chapterCount: 12, views: 1, rating: 0, ratingCount: 0, followers: 1, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '',
  createdAt: NOW, updatedAt: NOW, description: 'Giới thiệu', bannerUrl: null, commentCount: 0, latestChapters: [], firstAudioN: null, tags: [], viewer: v,
})
const info = (v: StoryDetail['viewer']) => render(<InfoTab story={story(v)} reviews={[]} now={NOW} />)
const user = (id: string, name: string) => ({ id, name, avatarUrl: null })
const comment = (id: string, by: string, replies: Comment[] = []): Comment => ({ id, user: user(by, `Tên ${by}`), body: id, chapterN: null, likes: 0, likedByViewer: false, createdAt: NOW, replies })
const comments = (items: Comment[], viewerId: string | null = 'me') =>
  render(<CommentList slug="x" title="T" initial={{ items, page: 1, pageSize: 20, total: items.length, hasMore: false }} total={items.length} sort="new" viewerId={viewerId} now={NOW} />)
const names = (d: HTMLElement) => within(d).getAllByRole('radio').map((r) => r.closest('label')!.textContent)

it('báo cáo truyện: đủ lý do, phải chọn một, gửi kèm ghi chú, xong thì cảm ơn', async () => {
  info(viewer)
  fireEvent.click(screen.getByRole('button', { name: 'Báo cáo truyện' }))
  const d = screen.getByRole('dialog', { name: 'Báo cáo truyện' })
  expect(names(d)).toEqual(STORY_REPORT_REASONS.map((r) => r.label))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi báo cáo' }))
  expect(within(d).getByRole('alert')).toHaveTextContent('Chọn một lý do')
  expect(apiFetch).not.toHaveBeenCalled()
  fireEvent.click(within(d).getByLabelText('Truyện 18+ không gắn nhãn'))
  fireEvent.change(within(d).getByLabelText(/Ghi chú/), { target: { value: ' Chương 3 ' } })
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi báo cáo' }))
  expect(await within(d).findByRole('status')).toHaveTextContent('Đã gửi báo cáo')
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/stories/x/report')
  expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'POST', body: JSON.stringify({ reason: 'rating', note: 'Chương 3' }) })
  expect(within(d).queryByRole('button', { name: 'Gửi báo cáo' })).toBeNull()
})
it('truyện của mình không có nút báo cáo truyện', () => {
  info({ ...viewer, isOwner: true })
  expect(screen.queryByRole('button', { name: 'Báo cáo truyện' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Báo vi phạm bản quyền' })).toBeInTheDocument()
})
it('khách bấm thì sang đăng nhập; phiên hết hạn lúc gửi cũng vậy; lỗi khác hiện lời của máy chủ', async () => {
  const { unmount } = info(null)
  fireEvent.click(screen.getByRole('button', { name: 'Báo cáo truyện' }))
  expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fx')
  expect(screen.queryByRole('dialog')).toBeNull()
  unmount()
  nav.push.mockClear()
  info(viewer)
  fireEvent.click(screen.getByRole('button', { name: 'Báo cáo truyện' }))
  const d = screen.getByRole('dialog')
  fireEvent.click(within(d).getByLabelText('Khác'))
  apiFetch.mockRejectedValueOnce(new ApiClientError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút'))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi báo cáo' }))
  expect(await within(d).findByRole('alert')).toHaveTextContent('Bạn thao tác quá nhanh')
  apiFetch.mockRejectedValueOnce(new ApiClientError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi báo cáo' }))
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fx'))
})
it('bình luận và trả lời của người khác có "Báo cáo người này", của mình thì không', async () => {
  comments([comment('c1', 'an', [comment('r1', 'me'), comment('r2', 'binh')]), comment('c2', 'me')])
  expect(screen.getAllByTestId('comment').map((row) => within(row).queryByRole('button', { name: 'Báo cáo người này' }) !== null)).toEqual([true, false, true, false])
  fireEvent.click(within(screen.getAllByTestId('comment')[2]).getByRole('button', { name: 'Báo cáo người này' }))
  const d = screen.getByRole('dialog', { name: 'Báo cáo Tên binh' })
  expect(names(d)).toEqual(USER_REPORT_REASONS.map((r) => r.label))
  fireEvent.click(within(d).getByLabelText('Giả mạo người khác'))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi báo cáo' }))
  await within(d).findByRole('status')
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/users/binh/report')
  expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'POST', body: JSON.stringify({ reason: 'impersonate', note: null }) })
})
it('khách báo cáo người viết bình luận: đăng nhập xong về đúng chương và kiểu sắp xếp', () => {
  render(<CommentList slug="x" title="T" initial={{ items: [comment('c1', 'an')], page: 1, pageSize: 20, total: 1, hasMore: false }} total={1} sort="top" viewerId={null} now={NOW} chapter={7} />)
  fireEvent.click(screen.getByRole('button', { name: 'Báo cáo người này' }))
  expect(nav.push).toHaveBeenCalledWith(`/dang-nhap?next=${encodeURIComponent('/truyen/x?sort=top&chapter=7')}`)
})
it('đánh giá của người khác có "Báo cáo người này", của mình thì không', () => {
  const review = (id: string, by: string): Review => ({ id, user: user(by, by), stars: 4, body: '', createdAt: NOW, updatedAt: NOW })
  render(<ReviewList slug="x" title="T" rating={4} total={2} initial={{ items: [review('a', 'an'), review('b', 'me')], page: 1, pageSize: 20, total: 2, hasMore: false }} viewerId="me" now={NOW} />)
  expect(screen.getAllByTestId('review').map((row) => within(row).queryByRole('button', { name: 'Báo cáo người này' }) !== null)).toEqual([true, false])
})
it('ba đánh giá ở trang truyện cũng có "Báo cáo người này"', () => {
  render(<InfoTab story={story(viewer)} reviews={[{ id: 'a', user: user('an', 'An'), stars: 4, body: '', createdAt: NOW, updatedAt: NOW }]} now={NOW} />)
  expect(within(screen.getByTestId('review')).getByRole('button', { name: 'Báo cáo người này' })).toBeInTheDocument()
})
