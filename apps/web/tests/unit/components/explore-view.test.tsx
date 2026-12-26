import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExploreView } from '@/components/explore/ExploreView'
import type { Paginated, StorySummary } from '@truyenoi/api/types'
import { listHref } from '@truyenoi/api/story-query'

const replace = vi.fn()
const apiFetch = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push() {}, back() {} }) }))
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))

const observers: ((e: { isIntersecting: boolean }[]) => void)[] = []
beforeEach(() => {
  observers.length = 0
  replace.mockReset()
  apiFetch.mockReset()
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  globalThis.IntersectionObserver = class {
    constructor(cb: (e: { isIntersecting: boolean }[]) => void) { observers.push(cb) }
    observe() {}
    disconnect() {}
    unobserve() {}
    takeRecords() { return [] }
  } as unknown as typeof IntersectionObserver
})
afterEach(() => vi.useRealTimers())

const story = (id: string): StorySummary => ({
  id, slug: id, title: `Truyện ${id}`, type: 'comic', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'A' }, genres: [],
  chapterCount: 1, views: 1, rating: 1, ratingCount: 1, followers: 1, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
})
const page1 = (id: string, q = true): Paginated<StorySummary> => ({ items: [story(id)], page: 1, pageSize: 20, total: 5, hasMore: q })
const props = (initial: Paginated<StorySummary>, query = {}) => ({ initial, query, title: 'Khám phá', view: 'list' as const, genres: [], now: '2026-12-10T00:00:00.000Z' })
const sentinelHit = () => act(() => { observers.at(-1)?.([{ isIntersecting: true }]) })

describe('ExploreView races', () => {
  it('bỏ kết quả trang sau khi bộ lọc đã đổi, và không tải tiếp trước khi có trang 1 mới', async () => {
    let resolve!: (v: Paginated<StorySummary>) => void
    apiFetch.mockReturnValue(new Promise((r) => { resolve = r }))
    render(<ExploreView {...props(page1('a'), { type: 'comic' })} />)
    sentinelHit()
    expect(apiFetch).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ Truyện tranh' }))
    expect(replace).toHaveBeenCalledTimes(1)
    await act(async () => { resolve({ ...page1('stale'), page: 2, hasMore: false }) })
    expect(screen.queryByText('Truyện stale')).toBeNull()

    sentinelHit()
    expect(apiFetch).toHaveBeenCalledTimes(1)
  })

  it('trả lời muộn của URL không ghi đè chữ người dùng gõ thêm', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ExploreView {...props(page1('a'))} />)
    const input = screen.getByPlaceholderText('Tìm theo từ khóa…')
    fireEvent.change(input, { target: { value: 'kie' } })
    act(() => { vi.advanceTimersByTime(300) })
    expect(replace).toHaveBeenCalledTimes(1)
    fireEvent.change(input, { target: { value: 'kiem' } })
    act(() => { vi.advanceTimersByTime(300) })
    expect(replace).toHaveBeenCalledTimes(2)
    // The reply to the first search arrives after the second one was already sent.
    rerender(<ExploreView {...props(page1('b'), { q: 'kie' })} />)
    expect((input as HTMLInputElement).value).toBe('kiem')
  })

  it('đổi URL từ ngoài (lùi/tiến) thì ô tìm kiếm theo URL', () => {
    const { rerender } = render(<ExploreView {...props(page1('a'))} />)
    rerender(<ExploreView {...props(page1('b'), { q: 'xyz' })} />)
    expect((screen.getByPlaceholderText('Tìm theo từ khóa…') as HTMLInputElement).value).toBe('xyz')
  })

  it('giá trị đã gửi trước đó rồi được URL đưa lại từ ngoài thì ô tìm kiếm đồng bộ lại', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ExploreView {...props(page1('a'))} />)
    const input = screen.getByPlaceholderText('Tìm theo từ khóa…') as HTMLInputElement
    for (const v of ['a', '', 'b']) {
      fireEvent.change(input, { target: { value: v } })
      act(() => { vi.advanceTimersByTime(300) })
    }
    rerender(<ExploreView {...props(page1('r1'), { q: 'a' })} />)
    rerender(<ExploreView {...props(page1('r2'))} />)
    rerender(<ExploreView {...props(page1('r3'), { q: 'b' })} />)
    expect(input.value).toBe('b')
    // A link to an unfiltered list: q is absent, a value this mount sent earlier.
    rerender(<ExploreView {...props(page1('r4'))} />)
    expect(input.value).toBe('')
  })
})

describe('ExploreView bộ lọc và tìm kiếm', () => {
  const web = () => { window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia }
  const genres = [{ slug: 'a', name: 'Aa' }, { slug: 'b', name: 'Bb' }]
  const withGenres = (p: ReturnType<typeof props>) => ({ ...p, genres })

  it('hai thay đổi liên tiếp trước khi render lại không mất nhau', () => {
    web()
    apiFetch.mockResolvedValue([])
    render(<ExploreView {...withGenres(props(page1('a')))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    const a = screen.getByRole('button', { name: 'Aa' })
    const b = screen.getByRole('button', { name: 'Bb' })
    act(() => { a.click(); b.click() })
    expect(replace).toHaveBeenLastCalledWith('/kham-pha?genres=a%2Cb', { scroll: false })
  })

  it('lùi/tiến làm ô tác giả của bảng lọc theo URL', () => {
    web()
    apiFetch.mockResolvedValue([])
    const { rerender } = render(<ExploreView {...props(page1('a'))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    rerender(<ExploreView {...props(page1('b'), { author: 'Minh' })} />)
    expect((screen.getByLabelText('Tác giả') as HTMLInputElement).value).toBe('Minh')
  })

  it('tìm kiếm có URL trùng URL hiện tại không để lại giá trị trong hàng đợi', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ExploreView {...props(page1('a'))} />)
    const input = screen.getByPlaceholderText('Tìm theo từ khóa…') as HTMLInputElement
    for (const v of ['a', 'a ']) {
      fireEvent.change(input, { target: { value: v } })
      act(() => { vi.advanceTimersByTime(300) })
    }
    expect(replace).toHaveBeenCalledTimes(1)
    rerender(<ExploreView {...props(page1('r1'), { q: 'a' })} />)
    rerender(<ExploreView {...props(page1('r2'), { q: 'b' })} />)
    expect(input.value).toBe('b')
    rerender(<ExploreView {...props(page1('r3'), { q: 'a' })} />)
    expect(input.value).toBe('a')
  })

  it('nút lọc và tiêu đề có thuộc tính trạng thái trên app', () => {
    render(<ExploreView {...props(page1('a'))} />)
    const f = screen.getByRole('button', { name: 'Bộ lọc' })
    expect(screen.getByRole('button', { name: /Khám phá/ })).toHaveAttribute('aria-haspopup', 'dialog')
    expect(f).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(f)
    expect(f).toHaveAttribute('aria-expanded', 'true')
  })

  it('nút Thử lại đủ 44px trên app', async () => {
    apiFetch.mockRejectedValue(new Error('x'))
    render(<ExploreView {...props(page1('a'))} />)
    sentinelHit()
    const retry = await screen.findByRole('button', { name: 'Thử lại' })
    // Button's default size is 44px tall below md and on coarse pointers.
    expect(retry.className).toMatch(/(^| )h-11( |$)/)
  })

  it('số truyện trên nút áp dụng báo đang đếm khi bộ lọc nháp đổi, không giữ số cũ', async () => {
    let n = 0
    apiFetch.mockImplementation(() => new Promise((r) => { n++; setTimeout(() => r({ ...page1('x'), total: n === 1 ? 7 : 3 }), 50) }))
    vi.useFakeTimers()
    render(<ExploreView {...withGenres(props(page1('a')))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(400) })
    expect(screen.getByRole('button', { name: 'Xem 7 truyện' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Aa' }))
    expect(screen.queryByRole('button', { name: 'Xem 7 truyện' })).toBeNull()
    expect(screen.getByRole('button', { name: /Đang đếm/ })).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(400) })
    expect(screen.getByRole('button', { name: 'Xem 3 truyện' })).toBeInTheDocument()
  })

  it('trả lời muộn của lần sửa cũ không đè lựa chọn mới hơn và không remount panel', () => {
    web()
    apiFetch.mockResolvedValue([])
    const { rerender } = render(<ExploreView {...withGenres(props(page1('a')))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bb' }))
    const bb = screen.getByRole('button', { name: 'Bb' })
    expect(replace).toHaveBeenCalledTimes(2)
    // The reply to the first edit (genres=a) arrives while genres=a,b is still pending.
    rerender(<ExploreView {...withGenres(props(page1('r1'), { genres: ['a'] }))} />)
    expect(screen.getByRole('button', { name: 'Bb' })).toBe(bb)
    expect(bb).toHaveAttribute('aria-pressed', 'true')
    // The reply to the latest edit is consumed normally.
    rerender(<ExploreView {...withGenres(props(page1('r2'), { genres: ['a', 'b'] }))} />)
    expect(screen.getByRole('button', { name: 'Bb' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('hàng đợi [Y, X, Y] chỉ nhận trả lời của Y cuối thì không bị coi là cũ, cuộn vô hạn vẫn chạy', () => {
    web()
    apiFetch.mockResolvedValue([])
    const { rerender } = render(<ExploreView {...withGenres(props(page1('a')))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aa' })) // Y
    fireEvent.click(screen.getByRole('button', { name: 'Bb' })) // X
    fireEvent.click(screen.getByRole('button', { name: 'Bb' })) // Y again
    expect(replace).toHaveBeenCalledTimes(3)
    // Next skipped the superseded navigations: only the last Y reply arrives.
    rerender(<ExploreView {...withGenres(props(page1('r1'), { genres: ['a'] }))} />)
    apiFetch.mockClear()
    sentinelHit()
    expect(apiFetch).toHaveBeenCalledTimes(1)
  })
})

describe('ExploreView xếp hạng theo khoảng', () => {
  const group = () => screen.queryByRole('group', { name: 'Xếp theo lượt đọc' })

  it('xếp theo lượt đọc thì có Ngày, Tuần, Tháng, Tất cả; chọn khoảng giữ bộ lọc khác', () => {
    render(<ExploreView {...props(page1('a'), { type: 'comic', sort: 'views', period: 'week' })} />)
    const g = group()!
    expect(['Ngày', 'Tuần', 'Tháng', 'Tất cả'].map((n) => within(g).getByRole('button', { name: n }).getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
    fireEvent.click(within(g).getByRole('button', { name: 'Ngày' }))
    expect(replace).toHaveBeenLastCalledWith('/kham-pha?type=comic&sort=views&period=day', { scroll: false })
    fireEvent.click(within(g).getByRole('button', { name: 'Tất cả' }))
    expect(replace).toHaveBeenLastCalledWith('/kham-pha?type=comic&sort=views', { scroll: false })
  })
  it('bảng xếp hạng mặc định Tuần; sắp xếp khác thì không có lựa chọn khoảng', () => {
    expect(listHref('rank')).toBe('/kham-pha?list=rank&sort=views&period=week')
    const { unmount } = render(<ExploreView {...props(page1('a'), { sort: 'rating' })} />)
    expect(group()).toBeNull()
    unmount()
    render(<ExploreView {...props(page1('a'))} />)
    expect(group()).toBeNull()
  })
})

describe('ExploreView empty search', () => {
  const empty: Paginated<StorySummary> = { items: [], page: 1, pageSize: 20, total: 0, hasMore: false }
  const twoFilters = { type: 'comic' as const, status: 'completed' as const }
  // Dropping the type leaves the status filter (4 stories); dropping the status leaves the type filter (9 stories).
  const counts = (url: string) => Promise.resolve({ items: [], page: 1, pageSize: 1, total: url.includes('type=comic') ? 9 : 4, hasMore: false })

  it('đếm số truyện khi bỏ từng bộ lọc và bấm gợi ý thì bỏ bộ lọc đó', async () => {
    apiFetch.mockImplementation(counts)
    render(<ExploreView {...props(empty, twoFilters)} />)
    expect(screen.getByText('Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện.')).toBeInTheDocument()
    const btn = await screen.findByRole('button', { name: 'Bỏ Hoàn thành · 9 truyện' })
    expect(screen.getByRole('button', { name: 'Bỏ Truyện tranh · 4 truyện' })).toBeInTheDocument()
    expect(apiFetch).toHaveBeenCalledTimes(2)
    for (const [url] of apiFetch.mock.calls) expect(url).toMatch(/^\/api\/v1\/stories\?.*pageSize=1/)
    fireEvent.click(btn)
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace.mock.calls[0][0]).toContain('type=comic')
    expect(replace.mock.calls[0][0]).not.toContain('completed')
  })

  it('có kết quả thì không đếm', () => {
    render(<ExploreView {...props({ ...page1('a'), hasMore: false }, twoFilters)} />)
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('đang chờ trang mới sau khi bấm gợi ý thì không đếm lại', async () => {
    apiFetch.mockImplementation(counts)
    // The navigation is still in flight, so the transition stays pending.
    replace.mockReturnValue(new Promise(() => {}))
    render(<ExploreView {...props(empty, twoFilters)} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Bỏ Hoàn thành · 9 truyện' }))
    await act(async () => {})
    expect(apiFetch).toHaveBeenCalledTimes(2)
  })

  it('chỉ có từ khóa: báo theo từ khóa và cho xóa từ khóa', () => {
    vi.useFakeTimers()
    render(<ExploreView {...props(empty, { q: 'xyz' })} />)
    expect(screen.getByText('Không tìm thấy truyện nào cho “xyz”.')).toBeInTheDocument()
    expect(screen.queryByText(/khớp bộ lọc/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Xóa từ khóa' }))
    expect(screen.getByLabelText('Tìm theo từ khóa')).toHaveValue('')
    act(() => { vi.advanceTimersByTime(300) })
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace.mock.calls[0][0]).not.toContain('q=')
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('không từ khóa, không bộ lọc: báo chưa có truyện', () => {
    render(<ExploreView {...props(empty)} />)
    expect(screen.getByText('Chưa có truyện nào.')).toBeInTheDocument()
  })
})

describe('ExploreView mở truyện', () => {
  it.each(['list', 'grid'] as const)('lọc Audio thì vào chế độ Nghe, bỏ lọc thì Đọc (%s)', (view) => {
    render(<ExploreView {...props(page1('a'), { type: 'audio' })} view={view} />)
    const link = screen.getByRole('link', { name: /Truyện a/ })
    expect(link).toHaveAttribute('href', '/truyen/a?mode=listen')
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ Audio' }))
    expect(link).toHaveAttribute('href', '/truyen/a')
  })
})
