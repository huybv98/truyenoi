import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { Header } from '@/components/shell/Header'
import { BottomNav, activeNavKey } from '@/components/shell/BottomNav'
import { MegaMenu } from '@/components/shell/MegaMenu'
import { Rail } from '@/components/story/Rail'
import { Chip } from '@/components/common/Chip'
import { StoryCard } from '@/components/story/StoryCard'
import { screenTitle } from '@/components/shell/SiteChrome'
import { UnreadProvider } from '@/components/shell/unread'
import { GenreTags } from '@/components/story/GenreTags'
import { HeroCarousel } from '@/components/story/HeroCarousel'
import { StoryListItem } from '@/components/story/StoryListItem'
import type { StorySummary } from '@truyenoi/api/types'

const nav = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav }))
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia

const g = (n: number) => ({ slug: `g${n}`, name: `Thể loại ${n}` })
const story: StorySummary = {
  id: 's1', slug: 's1', title: 'Truyện thử', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Tác Giả' },
  genres: [g(1)], chapterCount: 12, views: 12500, rating: 4.56, ratingCount: 3, followers: 1, hasAudio: false, translated: false, editorPick: false, adult: false,
  summary: 'Tóm tắt', createdAt: '2026-01-02T03:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z',
}

describe('shell', () => {
  it.each([['/', '', 'home'], ['/kham-pha', 'type=comic', 'comic'], ['/kham-pha', 'type=audio', 'audio'], ['/kham-pha', '', null], ['/tu-truyen', '', 'library'], ['/toi', '', 'me'], ['/truyen/x', '', null]])(
    'activeNavKey(%s?%s) = %s', (p, q, k) => { expect(activeNavKey(p, new URLSearchParams(q))).toBe(k) })

  it.each([['/', null], ['/kham-pha', null], ['/truyen/x', 'Trang truyện'], ['/truyen/x/binh-luan', 'Bình luận'], ['/truyen/x/danh-gia', 'Đánh giá'], ['/dang-nhap', 'Đăng nhập'],
    ['/dang-ky', 'Đăng ký'], ['/quen-mat-khau', 'Quên mật khẩu'], ['/tac-gia/truyen', 'Khu tác giả'], ['/quan-tri', 'Quản trị'], ['/thong-bao', 'Thông báo'], ['/toi/dang-ky-tac-gia', 'Đăng ký tác giả']])(
    'screenTitle(%s) = %s', (p, t) => { expect(screenTitle(p)).toBe(t) })

  it('GenreTags hiện +N: app 2 chip, web 3 chip', () => {
    render(<GenreTags genres={[g(1), g(2), g(3), g(4), g(5)]} />)
    expect(screen.getByText('+3')).toHaveClass('md:hidden')
    expect(screen.getByText('+2')).toHaveClass('max-md:hidden')
  })

  it('lời chào khách', () => {
    render(<ThemeProvider><Header variant="main" viewer={null} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.getByText('Xin chào!')).toBeInTheDocument()
  })

  it('lời chào có tên và nút quay lại màn phụ', () => {
    const me = { id: 'u', name: 'Minh An', email: 'a@b.c', avatarUrl: null, role: 'reader' as const, showAdult: false, readerSettings: null }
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
    rerender(<StoryListItem story={{ ...story, rating: 0, ratingCount: 0 }} metaKind="rating" now={now} />)
    expect(screen.getByText(/Chưa có đánh giá/)).toBeInTheDocument()
    rerender(<StoryListItem story={story} metaKind="updated" now={now} />)
    expect(screen.getByText(/60 phút|1 giờ/)).toBeInTheDocument()
  })

  it('StoryListItem xếp theo lượt đọc có khoảng thì hiện lượt của khoảng', () => {
    const now = new Date('2026-12-10T01:00:00.000Z')
    const ranked = { ...story, periodViews: 2400 }
    const { rerender } = render(<StoryListItem story={ranked} metaKind="views" period="day" now={now} />)
    expect(screen.getByText(/2k lượt đọc hôm nay/)).toBeInTheDocument()
    rerender(<StoryListItem story={ranked} metaKind="views" period="week" now={now} />)
    expect(screen.getByText(/2k lượt đọc 7 ngày qua/)).toBeInTheDocument()
    rerender(<StoryListItem story={ranked} metaKind="views" period="month" now={now} />)
    expect(screen.getByText(/2k lượt đọc 30 ngày qua/)).toBeInTheDocument()
    rerender(<StoryListItem story={story} metaKind="views" now={now} />)
    expect(screen.getByText(/13k lượt đọc$/)).toBeInTheDocument()
  })
})

describe('HeroCarousel', () => {
  const stories = [story, { ...story, id: 's2', slug: 's2' }]
  const x = () => document.querySelector<HTMLElement>('section > div')!.style.transform

  it('nút trước và sau đủ 44px trên máy tính bảng cảm ứng', () => {
    render(<HeroCarousel stories={stories} />)
    for (const name of ['Truyện trước', 'Truyện sau']) expect(screen.getByRole('button', { name }).className).toContain('md:pointer-coarse:size-11')
  })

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

describe('Header', () => {
  const me = { id: 'u', name: 'Minh An', email: 'a@b.c', avatarUrl: null, role: 'reader' as const, showAdult: false, readerSettings: null }
  const sub = (path = '/truyen/x') => <ThemeProvider><Header variant="sub" title="Trang truyện" viewer={me} genres={[]} path={path} /></ThemeProvider>
  afterEach(() => { nav.back.mockClear(); nav.push.mockClear(); Object.defineProperty(document, 'referrer', { value: '', configurable: true }) })

  it('không có lịch sử trong site thì về trang chủ, không router.back', () => {
    render(sub())
    fireEvent.click(screen.getByRole('link', { name: /Trang truyện/ }))
    expect(nav.back).not.toHaveBeenCalled()
    expect(nav.push).toHaveBeenCalledWith('/')
  })

  it('đã điều hướng trong site thì quay lại; referrer cùng origin cũng tính', () => {
    const { rerender } = render(sub('/'))
    window.history.pushState({}, '', '/truyen/x') // what a real push navigation adds
    rerender(sub('/truyen/x'))
    fireEvent.click(screen.getByRole('link', { name: /Trang truyện/ }))
    expect(nav.back).toHaveBeenCalledTimes(1)
  })

  it('push chỉ đổi query thì vẫn tính là lịch sử trong site', () => {
    const { rerender } = render(sub('/kham-pha'))
    window.history.pushState({}, '', '/kham-pha?genres=a')
    rerender(sub('/kham-pha?genres=a'))
    fireEvent.click(screen.getByRole('link', { name: /Trang truyện/ }))
    expect(nav.back).toHaveBeenCalledTimes(1)
    expect(nav.push).not.toHaveBeenCalled()
  })

  it('đổi query (router.replace) không tính là lịch sử trong site', () => {
    const { rerender } = render(sub('/kham-pha'))
    window.history.replaceState({}, '', '/kham-pha?type=comic') // replace keeps history.length
    rerender(sub('/kham-pha?type=comic'))
    fireEvent.click(screen.getByRole('link', { name: /Trang truyện/ }))
    expect(nav.back).not.toHaveBeenCalled()
    expect(nav.push).toHaveBeenCalledWith('/')
  })

  it('avatar và nút Đăng nhập đủ 44px trên máy tính bảng cảm ứng', () => {
    const { unmount } = render(sub())
    expect(screen.getByRole('link', { name: 'Tài khoản' }).className).toContain('md:pointer-coarse:size-11')
    unmount()
    render(<ThemeProvider><Header variant="main" viewer={null} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.getByRole('link', { name: 'Đăng nhập' }).className).toContain('md:pointer-coarse:min-h-11')
  })

  it('liên kết điều hướng chính và nút Khám phá đủ 44px trên máy tính bảng cảm ứng', () => {
    render(<ThemeProvider><Header variant="main" viewer={null} genres={[]} path="/" /></ThemeProvider>)
    const nav = screen.getByRole('navigation', { name: 'Chính' })
    for (const name of ['Trang chủ', /Khám phá/, 'Tủ truyện']) expect(within(nav).getByRole('link', { name }).className).toContain('pointer-coarse:min-h-11')
  })

  it('referrer cùng origin cho phép quay lại', () => {
    Object.defineProperty(document, 'referrer', { value: `${window.location.origin}/kham-pha`, configurable: true })
    render(sub())
    fireEvent.click(screen.getByRole('link', { name: /Trang truyện/ }))
    expect(nav.back).toHaveBeenCalledTimes(1)
  })

  it('phím bổ trợ để trình duyệt xử lý', () => {
    render(sub())
    const a = screen.getByRole('link', { name: /Trang truyện/ })
    fireEvent.click(a, { ctrlKey: true })
    fireEvent.click(a, { metaKey: true })
    expect(nav.back).not.toHaveBeenCalled()
    expect(nav.push).not.toHaveBeenCalled()
  })

  it('nút đổi giao diện có aria-pressed theo chế độ tối', () => {
    render(sub())
    const b = screen.getByRole('button', { name: 'Đổi sáng / tối' })
    expect(b).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(b)
    expect(b).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('BottomNav', () => {
  it('chỉ mục đang xem có aria-current', () => {
    render(<BottomNav active="library" />)
    expect(screen.getByRole('link', { name: 'Tủ truyện' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Trang chủ' })).not.toHaveAttribute('aria-current')
  })
})

describe('MegaMenu', () => {
  const genres = [g(1), g(2)]
  it('là disclosure: không aria-haspopup, mở bằng focus và đóng bằng Escape', () => {
    render(<MegaMenu genres={genres} active={false} />)
    const t = screen.getByRole('link', { name: /Khám phá/ })
    expect(t).not.toHaveAttribute('aria-haspopup')
    expect(t).toHaveAttribute('aria-expanded', 'false')
    act(() => t.focus())
    expect(t).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(t.getAttribute('aria-controls')!)).toBeInTheDocument()
    fireEvent.keyDown(t, { key: 'Escape' })
    expect(t).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Thể loại 1')).not.toBeInTheDocument()
  })
  it('Tab ra ngoài thì đóng', () => {
    render(<><MegaMenu genres={genres} active={false} /><button>ngoài</button></>)
    const t = screen.getByRole('link', { name: /Khám phá/ })
    act(() => t.focus())
    act(() => screen.getByText('ngoài').focus())
    expect(t).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('Chip / StoryCard', () => {
  it('Chip có thể bỏ có tên truy cập "Bỏ x"', () => {
    render(<Chip removable>Đang ra</Chip>)
    expect(screen.getByRole('button', { name: 'Bỏ Đang ra' })).toBeInTheDocument()
  })
  it('icon audio của StoryCard có role img', () => {
    render(<StoryCard story={{ ...story, hasAudio: true }} href="/x" meta="m" />)
    expect(screen.getByRole('img', { name: 'Có audio' })).toBeInTheDocument()
  })
})

describe('Rail', () => {
  const mm = (matches: boolean) => { window.matchMedia = ((q: string) => ({ matches, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia }
  afterEach(() => { vi.unstubAllGlobals(); mm(false) })

  it('ngoài màn hình thì không tự cuộn, vào lại thì chạy', () => {
    vi.useFakeTimers()
    let cb: IntersectionObserverCallback = () => {}
    vi.stubGlobal('IntersectionObserver', class { constructor(c: IntersectionObserverCallback) { cb = c } observe() {} disconnect() {} })
    try {
      const { container } = render(<Rail><div>a</div><div>b</div></Rail>)
      const el = container.firstElementChild as HTMLElement
      const scroll = vi.fn()
      el.scrollTo = scroll as unknown as typeof el.scrollTo
      act(() => cb([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver))
      act(() => { vi.advanceTimersByTime(20000) })
      expect(scroll).not.toHaveBeenCalled()
      act(() => cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
      act(() => { vi.advanceTimersByTime(6100) })
      expect(scroll).toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })

  it('trên web không tự cuộn', () => {
    vi.useFakeTimers()
    mm(true)
    try {
      const { container } = render(<Rail><div>a</div><div>b</div></Rail>)
      const el = container.firstElementChild as HTMLElement
      const scroll = vi.fn()
      el.scrollTo = scroll as unknown as typeof el.scrollTo
      act(() => { vi.advanceTimersByTime(20000) })
      expect(scroll).not.toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })
})

describe('HeroCarousel focus', () => {
  it('focus bàn phím tạm dừng, blur chạy tiếp', () => {
    vi.useFakeTimers()
    try {
      render(<HeroCarousel stories={[story, { ...story, id: 's2', slug: 's2' }]} />)
      const sec = screen.getByRole('region')
      const x = () => document.querySelector<HTMLElement>('section > div')!.style.transform
      fireEvent.focus(sec)
      act(() => { vi.advanceTimersByTime(60000) })
      expect(x()).toBe('translateX(0%)')
      fireEvent.blur(sec)
      act(() => { vi.advanceTimersByTime(4600) })
      expect(x()).toBe('translateX(-100%)')
    } finally { vi.useRealTimers() }
  })
})

describe('số thông báo chưa đọc trên chuông', () => {
  const bell = (count: number) => render(<ThemeProvider><UnreadProvider count={count}><Header variant="main" viewer={null} genres={[]} path="/" /></UnreadProvider></ThemeProvider>)
  it.each([[3, '3'], [9, '9'], [10, '9+'], [42, '9+']])('%i chưa đọc hiện %s, tên chuông có số', (count, shown) => {
    bell(count)
    expect(screen.getByRole('link', { name: `Thông báo, ${count} chưa đọc` })).toBeInTheDocument()
    expect(screen.getByTestId('bell-count')).toHaveTextContent(shown)
  })
  it('0 chưa đọc: không có số, tên chuông chỉ là Thông báo', () => {
    bell(0)
    expect(screen.getByRole('link', { name: 'Thông báo' })).toBeInTheDocument()
    expect(screen.queryByTestId('bell-count')).toBeNull()
  })
  it('ngoài provider coi như 0', () => {
    render(<ThemeProvider><Header variant="main" viewer={null} genres={[]} path="/" /></ThemeProvider>)
    expect(screen.queryByTestId('bell-count')).toBeNull()
  })
})
