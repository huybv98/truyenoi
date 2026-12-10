import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExploreView } from '@/components/explore/ExploreView'
import type { Paginated, StorySummary } from '@/lib/api/types'

const replace = vi.fn()
const apiFetch = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push() {}, back() {} }) }))
vi.mock('@/lib/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))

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
  chapterCount: 1, views: 1, rating: 1, followers: 1, hasAudio: false, translated: false, editorPick: false, summary: '',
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
