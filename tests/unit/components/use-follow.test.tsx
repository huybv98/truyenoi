import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFollow } from '@/components/story-page/use-follow'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/truyen/kt',
  useSearchParams: () => new URLSearchParams(),
}))

type Resolve = (body: unknown, status?: number) => void
// Each fetch call stays pending until the test resolves it, so taps can land while a request is in flight.
function deferredFetch() {
  const calls: { method: string; resolve: Resolve; reject: (e: unknown) => void }[] = []
  const fn = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
    calls.push({
      method: init?.method ?? 'GET',
      reject,
      resolve: (body, status = 200) => resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })),
    })
  }))
  return { fn, calls }
}

afterEach(() => { vi.unstubAllGlobals() })

describe('useFollow', () => {
  it('tap cuối cùng thắng: bấm hai lần khi đang chờ thì gửi PUT rồi DELETE, kết quả theo lần bấm cuối', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))

    act(() => { void result.current.toggle() })
    act(() => { void result.current.toggle() })
    expect(result.current.following).toBe(false)

    await act(async () => { calls[0]!.resolve({ following: true }) })
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls.map((c) => c.method)).toEqual(['PUT', 'DELETE'])

    await act(async () => { calls[1]!.resolve({ following: false }) })
    await waitFor(() => expect(result.current.following).toBe(false))
    expect(result.current.error).toBeNull()
  })

  it('lỗi mạng: trả trạng thái về giá trị máy chủ đã xác nhận và báo lỗi', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))

    act(() => { void result.current.toggle() })
    await act(async () => { calls[0]!.resolve({ error: { code: 'X', message: 'x' } }, 500) })

    await waitFor(() => expect(result.current.error).toBe('Không cập nhật được theo dõi, vui lòng thử lại.'))
    expect(result.current.following).toBe(false)
  })
})
