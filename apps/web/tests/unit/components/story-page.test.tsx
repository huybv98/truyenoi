import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { FollowButton } from '@/components/story-page/FollowButton'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChapterTab } from '@/components/story-page/ChapterTab'
import { ReadMore } from '@/components/story-page/ReadMore'
import { useGuestRead } from '@/components/story-page/use-guest-read'
import { pageList } from '@/components/story-page/Pager'
import { isListen, primaryAction } from '@/components/story-page/StoryActionBar'
import type { StoryDetail } from '@truyenoi/api/types'

const viewer: NonNullable<StoryDetail['viewer']> = { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false }
function s(o: { type?: 'text' | 'comic'; hasAudio?: boolean; firstAudioN?: number | null; viewer?: Partial<typeof viewer> | null } = {}): StoryDetail {
  return { slug: 'kt', type: o.type ?? 'text', hasAudio: o.hasAudio ?? true, firstAudioN: o.firstAudioN ?? 1, viewer: o.viewer === null ? null : { ...viewer, ...o.viewer } } as StoryDetail
}

describe('primaryAction', () => {
  it('nhãn nút chính', () => {
    expect(primaryAction('read', s({ viewer: null })).label).toBe('Đọc từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).label).toBe('Đọc tiếp chương 312')
    expect(primaryAction('listen', s({ viewer: { listenChapter: 305 } })).label).toBe('Nghe tiếp chương 305')
    expect(primaryAction('listen', s({ type: 'comic' })).label).toBe('Đọc từ đầu')
  })
  it('đường dẫn đọc và nghe', () => {
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).href).toBe('/truyen/kt/chuong/312?tiep=1')
    expect(primaryAction('read', s({ viewer: null })).href).toBe('/truyen/kt/chuong/1')
    expect(primaryAction('listen', s()).href).toBe('/truyen/kt/nghe/1')
  })
  it('nghe từ đầu mở chương có audio đầu tiên', () => {
    // Chapter 1 without narration made "Nghe từ đầu" a 404.
    expect(primaryAction('listen', s({ firstAudioN: 4 }))).toEqual({ label: 'Nghe từ đầu', href: '/truyen/kt/nghe/4' })
    expect(primaryAction('listen', s({ firstAudioN: 4, viewer: { listenChapter: 9 } })).href).toBe('/truyen/kt/nghe/9')
    expect(primaryAction('read', s({ firstAudioN: 4 })).href).toBe('/truyen/kt/chuong/1')
  })
  it('truyện không có audio luôn là Đọc', () => {
    expect(primaryAction('listen', s({ hasAudio: false })).label).toBe('Đọc từ đầu')
  })
})

describe('pageList', () => {
  it('1 2 3 … n quanh trang hiện tại', () => {
    expect(pageList(1, 10)).toEqual([1, 2, 'gap', 10])
    expect(pageList(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageList(2, 3)).toEqual([1, 2, 3])
  })
})

describe('FollowButton', () => {
  it('khách: HTML tĩnh là form GET sang đăng nhập, chạy được khi chưa hydrate', () => {
    const html = renderToString(<FollowButton loggedIn={false} loginNext="/truyen/kt?tab=chapters" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)
    expect(html).toContain('method="GET"')
    expect(html).toContain('action="/dang-nhap"')
    expect(html).toContain('name="next"')
    expect(html).toContain('value="/truyen/kt?tab=chapters"')
    expect(html).toContain('type="submit"')
  })
  it('đã đăng nhập: nút thường, không có form', () => {
    expect(renderToString(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false}>x</FollowButton>)).not.toContain('<form')
  })
  it('đã đăng nhập: nút bị khóa trước khi hydrate, khách thì không khóa', () => {
    expect(renderToString(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)).toContain('disabled=""')
    expect(renderToString(<FollowButton loggedIn={false} loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)).not.toContain('disabled=""')
  })
  it('đã đăng nhập: nút mở khóa sau khi mount', () => {
    render(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)
    expect(screen.getByRole('button', { name: 'Theo dõi' })).toBeEnabled()
  })
})

describe('khách đọc tiếp từ vị trí lưu trên máy', () => {
  afterEach(() => localStorage.clear())
  it('primaryAction dùng chương của khách khi chưa đăng nhập', () => {
    expect(primaryAction('read', s({ viewer: null }), 7)).toEqual({ label: 'Đọc tiếp chương 7', href: '/truyen/kt/chuong/7?tiep=1' })
    expect(primaryAction('listen', s({ viewer: null }), 7).label).toBe('Nghe từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 3 } }), 7).label).toBe('Đọc tiếp chương 3')
  })
  it.each([['7', 7], ['1', 1], ['10', 10], ['0', null], ['11', null], ['-2', null], ['1.5', null], ['abc', null], ['', null]])('đọc "%s" -> %s', (raw, want) => {
    localStorage.setItem('truyen-progress-kt', raw)
    expect(renderHook(() => useGuestRead('kt', true, 10)).result.current).toBe(want)
  })
  it('không có giá trị hoặc đã đăng nhập thì null', () => {
    expect(renderHook(() => useGuestRead('kt', true, 10)).result.current).toBeNull()
    localStorage.setItem('truyen-progress-kt', '7')
    expect(renderHook(() => useGuestRead('kt', false, 10)).result.current).toBeNull()
  })
})

describe('isListen', () => {
  it('chế độ nghe lấy từ props, không đọc href', () => {
    expect(isListen('listen', s())).toBe(true)
    expect(isListen('read', s())).toBe(false)
    expect(isListen('listen', s({ type: 'comic' }))).toBe(false)
  })
})

describe('ReadMore', () => {
  it('vùng chạm mở rộng lên trên, không chồng lên nội dung bên dưới', () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 100 })
    try {
      const { container } = render(<ReadMore text="x" />)
      expect(screen.getByRole('button', { name: /Xem thêm/ })).toBeInTheDocument()
      expect(container.innerHTML).not.toContain('-inset-y-3')
    } finally { delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight }
  })
})

describe('ChapterTab tìm kiếm', () => {
  const item = (n: number) => ({ n, title: `T${n}`, locked: false, priceCoins: 0, publishedAt: '2026-01-01T00:00:00.000Z', hasAudio: false, audioDurationSec: null })
  const initial = { items: [item(1)], page: 1, pageSize: 50, total: 1, hasMore: false }
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('gõ liên tiếp chỉ gửi một yêu cầu, có trạng thái đang tải, vùng live chỉ là dòng trạng thái', async () => {
    vi.useFakeTimers()
    const fetchFn = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ ...initial, items: [item(7)], total: 1 }), { status: 200, headers: { 'content-type': 'application/json' } })))
    vi.stubGlobal('fetch', fetchFn)
    const { container } = render(<ChapterTab slug="kt" initial={initial} latest={[]} mode="read" current={null} now="2026-12-10T00:00:00.000Z" />)
    const input = screen.getByLabelText('Tìm chương')
    fireEvent.change(input, { target: { value: '7' } })
    fireEvent.change(input, { target: { value: '70' } })
    expect(fetchFn).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải')
    await act(async () => { await vi.advanceTimersByTimeAsync(350) })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/Đang tải/)).toBeNull()
    expect(container.querySelector('section[aria-live]')).toBeNull()
  })

  it('chế độ nghe: chương có audio mở trang nghe, chương chưa có audio mở trang đọc', () => {
    const list = { ...initial, items: [{ ...item(1), hasAudio: true }, item(2)], total: 2 }
    render(<ChapterTab slug="kt" initial={list} latest={[]} mode="listen" current={null} now="2026-12-10T00:00:00.000Z" />)
    expect(screen.getAllByTestId('chapter-row').map((r) => r.getAttribute('href'))).toEqual(['/truyen/kt/nghe/1', '/truyen/kt/chuong/2'])
  })
})
