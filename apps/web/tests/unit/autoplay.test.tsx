import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAutoplay } from '@/lib/use-autoplay'

let reduced = false
beforeEach(() => {
  vi.useFakeTimers()
  reduced = false
  window.matchMedia = ((q: string) => ({ matches: reduced, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
})
afterEach(() => vi.useRealTimers())

const setup = (enabled = true) => {
  const tick = vi.fn()
  const hook = renderHook(() => useAutoplay(tick, { intervalMs: 6000, pauseMs: 8000, enabled }))
  return { tick, ...hook }
}

describe('useAutoplay', () => {
  it('chạy mỗi chu kỳ', () => {
    const { tick } = setup()
    act(() => { vi.advanceTimersByTime(12000) })
    expect(tick).toHaveBeenCalledTimes(2)
  })
  it('dừng pauseMs sau khi người dùng tương tác rồi chạy tiếp', () => {
    const { tick, result } = setup()
    act(() => { vi.advanceTimersByTime(5000) })
    act(() => result.current.pause())
    act(() => { vi.advanceTimersByTime(7900) })
    expect(tick).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(200) })
    expect(tick).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(6000) })
    expect(tick).toHaveBeenCalledTimes(2)
  })
  it('pause vô hạn đến khi resume', () => {
    const { tick, result } = setup()
    act(() => result.current.pause(Infinity))
    act(() => { vi.advanceTimersByTime(60000) })
    expect(tick).not.toHaveBeenCalled()
    act(() => result.current.resume())
    act(() => { vi.advanceTimersByTime(6000) })
    expect(tick).toHaveBeenCalledTimes(1)
  })
  it('không chạy khi giảm chuyển động hoặc tab ẩn', () => {
    reduced = true
    const { tick } = setup()
    act(() => { vi.advanceTimersByTime(12000) })
    expect(tick).not.toHaveBeenCalled()
    reduced = false
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    act(() => { vi.advanceTimersByTime(12000) })
    expect(tick).not.toHaveBeenCalled()
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    act(() => { vi.advanceTimersByTime(6000) })
    expect(tick).toHaveBeenCalledTimes(1)
  })
  it('dọn timer khi unmount hoặc tắt', () => {
    const { tick, unmount } = setup()
    unmount()
    act(() => { vi.advanceTimersByTime(20000) })
    expect(tick).not.toHaveBeenCalled()
    expect(setup(false).tick).not.toHaveBeenCalled()
  })
})
