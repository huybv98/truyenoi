import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthorDashboard } from '@/components/author/AuthorDashboard'
import { ReviewList } from '@/components/reviews/ReviewList'
import { ReviewSection } from '@/components/reviews/ReviewSection'
import { InfoTab } from '@/components/story-page/InfoTab'
import type { Review, StoryDetail } from '@truyenoi/api/types'

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav, usePathname: () => '/truyen/x', useSearchParams: () => new URLSearchParams() }))

// ReadMore measures its text; jsdom has no ResizeObserver.
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })

const NOW = '2026-12-10T08:00:00.000Z'
const story = (o: Partial<StoryDetail> = {}): StoryDetail => ({
  id: 's1', slug: 'x', title: 'Truyện thử', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Tác Giả' }, genres: [],
  chapterCount: 12, views: 1, rating: 4.25, ratingCount: 2, followers: 1, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '',
  createdAt: NOW, updatedAt: NOW, description: 'Giới thiệu', bannerUrl: null, commentCount: 0, latestChapters: [], firstAudioN: null, tags: [],
  viewer: { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false }, ...o,
})
const ratingStat = () => screen.getByText('Đánh giá', { selector: 'span' }).parentElement!

describe('số sao từ review', () => {
  it('ô Đánh giá: một chữ số thập phân, chưa ai chấm thì "Chưa có"', () => {
    const { unmount } = render(<InfoTab story={story()} reviews={[]} now={NOW} />)
    expect(within(ratingStat()).getByText('4.3')).toBeInTheDocument()
    unmount()
    render(<InfoTab story={story({ rating: 0, ratingCount: 0 })} reviews={[]} now={NOW} />)
    expect(within(ratingStat()).getByText('Chưa có')).toBeInTheDocument()
  })

  it('dòng truyện khu tác giả: ★ khi có, "Chưa có đánh giá" khi chưa', () => {
    const q = { usedBytes: 0, limitBytes: 1 }
    const s = story()
    render(<AuthorDashboard data={{ storyCount: 2, publishedChapters: 1, totalViews: 1, image: q, audio: q, stories: [
      { ...s, id: 'a1', title: 'Có sao', draftCount: 0, moderation: 'approved' as const, moderationNote: null }, { ...s, id: 'a2', title: 'Chưa sao', rating: 0, ratingCount: 0, draftCount: 0, moderation: 'approved' as const, moderationNote: null },
    ] }} />)
    const [first, second] = screen.getAllByTestId('author-story')
    expect(first).toHaveTextContent('★ 4.3')
    expect(second).toHaveTextContent('Chưa có đánh giá')
  })
})

const rv = (id: string, userId: string, stars = 4, body = ''): Review => ({ id, user: { id: userId, name: `Người ${id}`, avatarUrl: null }, stars, body, createdAt: NOW, updatedAt: NOW })
const viewer = (o: Partial<NonNullable<StoryDetail['viewer']>> = {}): StoryDetail['viewer'] =>
  ({ following: false, readChapter: 3, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: true, isOwner: false, ...o })
const section = (s: StoryDetail, reviews: Review[] = []) => render(<ReviewSection story={s} reviews={reviews} now={NOW} />)
it('liên kết "Xem tất cả" ghi số đánh giá người xem thấy được, dòng số sao vẫn là số của truyện', () => {
  const s = story({ ratingCount: 6 })
  const list = [rv('a', 'u-a'), rv('b', 'u-b'), rv('c', 'u-c')]
  const { rerender } = render(<ReviewSection story={s} reviews={list} reviewTotal={5} now={NOW} />)
  expect(screen.getByRole('link', { name: 'Xem tất cả 5 đánh giá' })).toBeInTheDocument()
  expect(screen.getByRole('heading')).toHaveTextContent('6 lượt')
  rerender(<ReviewSection story={s} reviews={list} reviewTotal={3} now={NOW} />)
  expect(screen.queryByRole('link')).toBeNull()
})
const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status })

describe('khối đánh giá', () => {
  let fetchFn: ReturnType<typeof vi.fn>
  beforeEach(() => { nav.push.mockClear(); nav.refresh.mockClear(); fetchFn = vi.fn(); vi.stubGlobal('fetch', fetchFn) })
  afterEach(() => vi.unstubAllGlobals())

  it('chấm: nút gửi khóa tới khi chọn sao, gửi PUT, xong hiện review của mình với Sửa và Xóa', async () => {
    section(story({ viewer: viewer() }))
    fireEvent.click(screen.getByRole('button', { name: 'Chấm điểm của bạn' }))
    const dialog = screen.getByRole('dialog')
    const send = within(dialog).getByRole('button', { name: 'Gửi đánh giá' })
    expect(send).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: '4 sao' }))
    expect(within(dialog).getByRole('button', { name: '4 sao' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(within(dialog).getByLabelText(/Nhận xét/), { target: { value: 'Hay' } })
    fetchFn.mockResolvedValueOnce(reply(200, rv('mine', 'u1', 4, 'Hay')))
    await act(async () => { fireEvent.click(send) })
    expect(fetchFn).toHaveBeenCalledWith('/api/v1/me/reviews/x', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ stars: 4, body: 'Hay' }) }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const mine = screen.getByTestId('my-review')
    expect(within(mine).getByText('Hay')).toBeInTheDocument()
    expect(within(mine).getByRole('img', { name: '4 sao' })).toBeInTheDocument()
    expect(within(mine).getByRole('button', { name: 'Sửa' })).toBeInTheDocument()
    expect(within(mine).getByRole('button', { name: 'Xóa' })).toBeInTheDocument()
    expect(nav.refresh).toHaveBeenCalled()
  })

  it('sửa mở form với số sao cũ; xóa hỏi xác nhận rồi gửi DELETE', async () => {
    section(story({ viewer: viewer({ review: rv('mine', 'u1', 2, 'Tạm') }) }))
    fireEvent.click(screen.getByRole('button', { name: 'Sửa' }))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: '2 sao' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(screen.getByRole('dialog')).getByLabelText(/Nhận xét/)).toHaveValue('Tạm')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }))
    fireEvent.click(within(screen.getByTestId('my-review')).getByRole('button', { name: 'Xóa' }))
    const confirm = screen.getByRole('alertdialog')
    expect(fetchFn).not.toHaveBeenCalled()
    fetchFn.mockResolvedValueOnce(reply(204))
    await act(async () => { fireEvent.click(within(confirm).getByRole('button', { name: 'Xóa' })) })
    expect(fetchFn).toHaveBeenCalledWith('/api/v1/me/reviews/x', expect.objectContaining({ method: 'DELETE' }))
    expect(screen.queryByTestId('my-review')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chấm điểm của bạn' })).toBeInTheDocument()
  })

  it('lỗi từ máy chủ hiện trong form; hết phiên thì sang đăng nhập', async () => {
    section(story({ viewer: viewer() }))
    fireEvent.click(screen.getByRole('button', { name: 'Chấm điểm của bạn' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '5 sao' }))
    fetchFn.mockResolvedValueOnce(reply(403, { error: { code: 'FORBIDDEN', message: 'Đọc ít nhất 1 chương để chấm điểm' } }))
    await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi đánh giá' })) })
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('Đọc ít nhất 1 chương để chấm điểm')
    fetchFn.mockResolvedValueOnce(reply(401, { error: { code: 'UNAUTHENTICATED', message: 'Cần đăng nhập' } }))
    await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi đánh giá' })) })
    expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fx')
  })

  it('khách bấm chấm điểm thì sang đăng nhập', () => {
    section(story({ viewer: null }))
    fireEvent.click(screen.getByRole('button', { name: 'Chấm điểm của bạn' }))
    expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fx')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('chưa đọc thì có gợi ý thay nút; tác giả không thấy nút cũng không thấy gợi ý', () => {
    const { unmount } = section(story({ viewer: viewer({ readChapter: null, canReview: false }) }))
    expect(screen.getByText('Đọc ít nhất 1 chương để chấm điểm.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chấm điểm của bạn' })).not.toBeInTheDocument()
    unmount()
    section(story({ viewer: viewer({ canReview: false }) }))
    expect(screen.queryByText('Đọc ít nhất 1 chương để chấm điểm.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chấm điểm của bạn' })).not.toBeInTheDocument()
  })

  it('chủ truyện chưa đọc chương nào cũng không thấy gợi ý đọc để chấm điểm', () => {
    section(story({ viewer: viewer({ readChapter: null, canReview: false, isOwner: true }) }))
    expect(screen.queryByText('Đọc ít nhất 1 chương để chấm điểm.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chấm điểm của bạn' })).not.toBeInTheDocument()
  })

  it('3 review mới nhất không lặp review của mình; link xem tất cả khi hơn 3', () => {
    const mine = rv('mine', 'u1', 5, 'Của tôi')
    const { unmount } = section(story({ rating: 4, ratingCount: 5, viewer: viewer({ review: mine }) }), [rv('a', 'ua'), mine, rv('b', 'ub'), rv('c', 'uc')])
    expect(screen.getByRole('heading', { name: /Đánh giá/ })).toHaveTextContent('★ 4.0 · 5 lượt')
    expect(screen.getAllByTestId('review')).toHaveLength(4) // 3 others + mine
    expect(within(screen.getByTestId('my-review')).getByText('Của tôi')).toBeInTheDocument()
    expect(screen.getAllByText('Của tôi')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Xem tất cả 5 đánh giá' })).toHaveAttribute('href', '/truyen/x/danh-gia')
    unmount()
    section(story({ ratingCount: 3 }), [rv('a', 'ua'), rv('b', 'ub'), rv('c', 'uc')])
    expect(screen.queryByRole('link', { name: /Xem tất cả/ })).not.toBeInTheDocument()
  })

  it('báo cáo review của người khác gửi POST', async () => {
    section(story({ viewer: viewer() }), [rv('a', 'ua')])
    fetchFn.mockResolvedValueOnce(reply(204))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Báo cáo' })) })
    expect(fetchFn).toHaveBeenCalledWith('/api/v1/reviews/a/report', expect.objectContaining({ method: 'POST' }))
  })
})

describe('trang tất cả đánh giá', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('xem thêm tải trang sau, nối thêm không trùng, hết thì ẩn nút', async () => {
    const fetchFn = vi.fn().mockResolvedValue(reply(200, { items: [rv('b', 'ub'), rv('c', 'uc', 5, 'Trang hai')], page: 2, pageSize: 20, total: 3, hasMore: false }))
    vi.stubGlobal('fetch', fetchFn)
    render(<ReviewList slug="x" title="Truyện thử" rating={4} total={3} initial={{ items: [rv('a', 'ua'), rv('b', 'ub')], page: 1, pageSize: 20, total: 3, hasMore: true }} viewerId="toi" now={NOW} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Đánh giá (3)')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Xem thêm đánh giá' })) })
    expect(fetchFn).toHaveBeenCalledWith('/api/v1/stories/x/reviews?page=2', expect.anything())
    expect(screen.getAllByTestId('review')).toHaveLength(3)
    expect(screen.getByText('Trang hai')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xem thêm đánh giá' })).not.toBeInTheDocument()
  })

  it('mọi người đánh giá đều bị chặn: tiêu đề đếm 0, điểm sao của truyện vẫn hiện', () => {
    render(<ReviewList slug="x" title="Truyện thử" rating={4} total={0} initial={{ items: [], page: 1, pageSize: 20, total: 0, hasMore: false }} viewerId="toi" now={NOW} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Đánh giá (0)')
    expect(screen.getByText('Truyện thử · ★ 4.0')).toBeInTheDocument()
  })
})
