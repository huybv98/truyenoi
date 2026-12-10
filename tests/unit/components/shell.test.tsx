import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { Header } from '@/components/shell/Header'
import { activeNavKey } from '@/components/shell/BottomNav'
import { screenTitle } from '@/components/shell/SiteChrome'
import { GenreTags } from '@/components/story/GenreTags'
import { HeroCarousel } from '@/components/story/HeroCarousel'
import { StoryListItem } from '@/components/story/StoryListItem'
import type { StorySummary } from '@/lib/api/types'

vi.mock('next/navigation', () => ({ useRouter: () => ({ back() {}, push() {} }) }))
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia

const g = (n: number) => ({ slug: `g${n}`, name: `Thể loại ${n}` })
const story: StorySummary = {
  id: 's1', slug: 's1', title: 'Truyện thử', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Tác Giả' },
  genres: [g(1)], chapterCount: 12, views: 12500, rating: 4.56, followers: 1, hasAudio: false, translated: false, editorPick: false,
  summary: 'Tóm tắt', createdAt: '2026-01-02T03:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z',
}

describe('shell', () => {
  it.each([['/', '', 'home'], ['/kham-pha', 'type=comic', 'comic'], ['/kham-pha', 'type=audio', 'audio'], ['/kham-pha', '', null], ['/tu-truyen', '', 'library'], ['/toi', '', 'me'], ['/truyen/x', '', null]])(
    'activeNavKey(%s?%s) = %s', (p, q, k) => { expect(activeNavKey(p, new URLSearchParams(q))).toBe(k) })

  it.each([['/', null], ['/kham-pha', null], ['/truyen/x', 'Trang truyện'], ['/truyen/x/binh-luan', 'Bình luận'], ['/dang-nhap', 'Đăng nhập'],
    ['/dang-ky', 'Đăng ký'], ['/quen-mat-khau', 'Quên mật khẩu'], ['/tac-gia/truyen', 'Khu tác giả'], ['/quan-tri', 'Quản trị'], ['/thong-bao', 'Thông báo']])(
    'screenTitle(%s) = %s', (p, t) => { expect(screenTitle(p)).toBe(t) })

  it('GenreTags hiện +N', () => {
    render(<GenreTags genres={[g(1), g(2), g(3), g(4), g(5)]} max={3} />)
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('lời chào khách', () => {
    render(<ThemeProvider><Header variant="main" viewer={null} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.getByText('Xin chào!')).toBeInTheDocument()
  })

  it('lời chào có tên và nút quay lại màn phụ', () => {
    const me = { id: 'u', name: 'Minh An', email: 'a@b.c', avatarUrl: null, role: 'reader' as const }
    const { unmount } = render(<ThemeProvider><Header variant="main" viewer={me} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.getByText('Xin chào, Minh An')).toBeInTheDocument()
    unmount()
    render(<ThemeProvider><Header variant="sub" title="Bình luận" viewer={me} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.getByRole('link', { name: /Bình luận/ })).toBeInTheDocument()
  })

  it('StoryListItem hiện thông tin theo kiểu sắp xếp', () => {
    const now = new Date('2026-12-10T01:00:00.000Z')
    const { rerender } = render(<StoryListItem story={story} metaKind="views" now={now} />)
    expect(screen.getByText(/13k lượt đọc/)).toBeInTheDocument()
    rerender(<StoryListItem story={story} metaKind="rating" now={now} />)
    expect(screen.getByText(/★ 4.6/)).toBeInTheDocument()
    rerender(<StoryListItem story={story} metaKind="updated" now={now} />)
    expect(screen.getByText(/60 phút|1 giờ/)).toBeInTheDocument()
  })
})

describe('HeroCarousel', () => {
  const stories = [story, { ...story, id: 's2', slug: 's2' }]
  const x = () => document.querySelector<HTMLElement>('section > div')!.style.transform

  it('chạm tạm dừng khoảng 8 giây rồi chạy tiếp, touchcancel cũng vậy', () => {
    vi.useFakeTimers()
    try {
      render(<HeroCarousel stories={stories} />)
      const sec = screen.getByRole('region')
      fireEvent.touchStart(sec, { touches: [{ clientX: 100 }] })
      act(() => { vi.advanceTimersByTime(60000) })
      expect(x()).toBe('translateX(0%)')
      fireEvent.touchCancel(sec)
      act(() => { vi.advanceTimersByTime(7900) })
      expect(x()).toBe('translateX(0%)')
      act(() => { vi.advanceTimersByTime(200) })
      expect(x()).toBe('translateX(-100%)')
    } finally { vi.useRealTimers() }
  })

  it('chuột vào dừng, chuột ra chạy tiếp; con trỏ cảm ứng không làm treo', () => {
    vi.useFakeTimers()
    try {
      render(<HeroCarousel stories={stories} />)
      const sec = screen.getByRole('region')
      fireEvent.pointerEnter(sec, { pointerType: 'touch' })
      act(() => { vi.advanceTimersByTime(4600) })
      expect(x()).toBe('translateX(-100%)')
      fireEvent.pointerEnter(sec, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(20000) })
      expect(x()).toBe('translateX(-100%)')
      fireEvent.pointerLeave(sec, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(4600) })
      expect(x()).toBe('translateX(0%)')
    } finally { vi.useRealTimers() }
  })
})
