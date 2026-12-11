import { act, render, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useChapterChain } from '@/components/reader/useChapterChain'
import { useReadProgress } from '@/components/reader/useReadProgress'
import type { Chapter } from '@/lib/api/types'

const puts = (f: ReturnType<typeof vi.fn>) => f.mock.calls.map(([, init]) => JSON.parse(init.body as string).n as number)

describe('useReadProgress', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    vi.useFakeTimers(); localStorage.clear()
    fetchMock = vi.fn(async () => new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('tối đa 1 PUT mỗi 2 giây, cuộc gọi cuối mang n mới nhất', () => {
    const { rerender } = renderHook(({ n }) => useReadProgress('s', n, true), { initialProps: { n: 1 } })
    expect(puts(fetchMock)).toEqual([1])
    rerender({ n: 2 }); rerender({ n: 3 })
    expect(puts(fetchMock)).toEqual([1])
    act(() => { vi.advanceTimersByTime(2000) })
    expect(puts(fetchMock)).toEqual([1, 3])
  })
  it('rời trang thì gửi nốt vị trí đang chờ', () => {
    const { rerender, unmount } = renderHook(({ n }) => useReadProgress('s', n, true), { initialProps: { n: 1 } })
    rerender({ n: 2 })
    unmount()
    expect(puts(fetchMock)).toEqual([1, 2])
    expect(fetchMock.mock.calls[1][1].keepalive).toBe(true)
  })
  it('pagehide gửi ngay bằng keepalive', () => {
    const { rerender } = renderHook(({ n }) => useReadProgress('s', n, true), { initialProps: { n: 1 } })
    rerender({ n: 2 })
    act(() => { window.dispatchEvent(new Event('pagehide')) })
    expect(puts(fetchMock)).toEqual([1, 2])
    expect(fetchMock.mock.calls[1][1].keepalive).toBe(true)
  })
  it('tab bị ẩn thì gửi nốt, tab đang hiện thì không', () => {
    const { rerender } = renderHook(({ n }) => useReadProgress('s', n, true), { initialProps: { n: 1 } })
    rerender({ n: 2 })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(puts(fetchMock)).toEqual([1])
    const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    vis.mockRestore()
    expect(puts(fetchMock)).toEqual([1, 2])
    expect(fetchMock.mock.calls[1][1].keepalive).toBe(true)
  })
  it('đăng xuất giữa chừng thì bỏ PUT đang chờ, không flush cũng không ghi máy', () => {
    const { rerender, unmount } = renderHook(({ n, on }) => useReadProgress('s', n, on), { initialProps: { n: 1, on: true } })
    rerender({ n: 2, on: true })
    rerender({ n: 3, on: false })
    act(() => { vi.advanceTimersByTime(5000) })
    unmount()
    expect(puts(fetchMock)).toEqual([1])
    expect(localStorage.getItem('truyen-progress-s')).toBe('3')
  })
  it('khách không gọi PUT, lưu trên máy', () => {
    renderHook(() => useReadProgress('s', 7, false))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('truyen-progress-s')).toBe('7')
  })
})

describe('useChapterChain', () => {
  const ch = (n: number): Chapter => ({ kind: 'text', story: { slug: 's', title: 'T', type: 'text', chapterCount: 5 }, n, title: 't', prevN: null, nextN: n + 1, commentCount: 0, paragraphs: ['a'] })
  const observers: { el: Element[]; cb: IntersectionObserverCallback; live: boolean }[] = []
  beforeEach(() => {
    observers.length = 0
    vi.stubGlobal('IntersectionObserver', class {
      o = { el: [] as Element[], cb: null as unknown as IntersectionObserverCallback, live: true }
      constructor(cb: IntersectionObserverCallback) { this.o.cb = cb; observers.push(this.o) }
      observe(e: Element) { this.o.el.push(e) }
      disconnect() { this.o.live = false }
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(ch(2)), { status: 200 })))
  })
  afterEach(() => vi.unstubAllGlobals())

  function Probe({ enabled }: { enabled: boolean }) {
    const { sentinelRef } = useChapterChain('s', ch(1), 5, enabled)
    return <div data-reader-body><section data-n={1} /><div ref={sentinelRef} /></div>
  }

  it('không gắn quan sát khi tắt, gắn lại khi bật', () => {
    const { rerender } = render(<Probe enabled={false} />)
    expect(observers.filter((o) => o.live)).toHaveLength(0)
    rerender(<Probe enabled />)
    expect(observers.filter((o) => o.live).length).toBeGreaterThan(0)
    rerender(<Probe enabled={false} />)
    expect(observers.filter((o) => o.live)).toHaveLength(0)
    rerender(<Probe enabled />)
    expect(observers.filter((o) => o.live).length).toBeGreaterThan(0)
  })
})
