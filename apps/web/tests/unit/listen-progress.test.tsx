import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useListenProgress } from '@/components/listen/useListenProgress'

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => { vi.useFakeTimers(); fetchMock = vi.fn(async () => new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetchMock) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const bodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string))

it('lưu vị trí mỗi 10 giây khi đang phát', () => {
  const { result } = renderHook(() => useListenProgress('s', 3, true, true))
  act(() => result.current.report(12.7))
  act(() => { vi.advanceTimersByTime(10_000) })
  expect(bodies()).toEqual([{ mode: 'listen', n: 3, positionSec: 12 }])
})
it('rời trang thì gửi nốt bằng keepalive, không gửi lại khi không đổi', () => {
  const { result, unmount } = renderHook(() => useListenProgress('s', 3, true, false))
  act(() => result.current.report(5))
  unmount()
  expect(bodies()).toEqual([{ mode: 'listen', n: 3, positionSec: 5 }])
  expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
})
it('khách không gọi PUT', () => {
  const { result, unmount } = renderHook(() => useListenProgress('s', 3, false, true))
  act(() => result.current.report(5)); act(() => { vi.advanceTimersByTime(20_000) }); unmount()
  expect(fetchMock).not.toHaveBeenCalled()
})
