import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFollow } from '@/components/story-page/use-follow'

const push = vi.hoisted(() => vi.fn())
const toast = vi.hoisted(() => vi.fn())
vi.mock('@/components/common/Toast', async (orig) => ({ ...(await orig<object>()), useToast: () => toast }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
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

afterEach(() => { vi.unstubAllGlobals(); push.mockClear(); toast.mockClear() })

describe('useFollow', () => {
  it('bấm một lần: báo đã theo dõi', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))
    act(() => { void result.current.toggle() })
    await act(async () => { calls[0]!.resolve({ following: true }) })
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Đã theo dõi truyện'))
  })

  // Follow then unfollow before the first reply: nothing changed overall, so there is nothing to report.
  it('bấm theo dõi rồi bỏ ngay: trạng thái cuối như lúc đầu thì không báo', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))
    act(() => { void result.current.toggle() })
    act(() => { void result.current.toggle() })
    await act(async () => { calls[0]!.resolve({ following: true }) })
    await waitFor(() => expect(calls).toHaveLength(2))
    await act(async () => { calls[1]!.resolve({ following: false }) })
    await waitFor(() => expect(result.current.following).toBe(false))
    expect(toast).not.toHaveBeenCalled()
  })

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

  it('tap thứ hai lỗi: hoàn tác về giá trị đã xác nhận, báo lỗi, rồi tap sau vẫn gửi request', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))

    act(() => { void result.current.toggle() })
    act(() => { void result.current.toggle() })
    await act(async () => { calls[0]!.resolve({ following: true }) })
    await waitFor(() => expect(calls).toHaveLength(2))
    await act(async () => { calls[1]!.resolve({ error: { code: 'X', message: 'x' } }, 500) })

    await waitFor(() => expect(result.current.error).toBe('Không cập nhật được theo dõi, vui lòng thử lại.'))
    expect(result.current.following).toBe(true)

    act(() => { void result.current.toggle() })
    await waitFor(() => expect(calls).toHaveLength(3))
    expect(calls[2]!.method).toBe('DELETE')
  })

  it('401: chuyển sang đăng nhập và quay lại đúng trang', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result } = renderHook(() => useFollow('kt', false, true))

    act(() => { void result.current.toggle() })
    await act(async () => { calls[0]!.resolve({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401) })

    await waitFor(() => expect(push).toHaveBeenCalledTimes(1))
    expect(push.mock.calls[0]![0]).toBe('/dang-nhap?next=%2Ftruyen%2Fkt')
    expect(result.current.error).toBeNull()
  })

  it('401 đến sau khi đã unmount thì không chuyển trang', async () => {
    const { fn, calls } = deferredFetch()
    vi.stubGlobal('fetch', fn)
    const { result, unmount } = renderHook(() => useFollow('kt', false, true))

    act(() => { void result.current.toggle() })
    unmount()
    await act(async () => { calls[0]!.resolve({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401) })

    expect(push).not.toHaveBeenCalled()
  })

  it('prop từ server đổi (router.refresh) thì trạng thái theo dõi đồng bộ lại', () => {
    const { result, rerender } = renderHook(({ init }) => useFollow('kt', init, true), { initialProps: { init: false } })
    expect(result.current.following).toBe(false)
    rerender({ init: true })
    expect(result.current.following).toBe(true)
  })
})
