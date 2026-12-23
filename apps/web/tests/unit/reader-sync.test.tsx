import { act, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { ReaderSettings } from '@truyenoi/api/types'
import { DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS } from '@truyenoi/api/reader-settings'

// Spec 2026-12-13-dong-bo-cai-dat-doc: the device copy and the account copy, newest edit wins; changes go up 1 s after the last one.
type Mod = typeof import('@/components/reader/readerSettings')
let mod: Mod
let fetchMock: Mock<(url: string, init: RequestInit) => Promise<Response>>
const T1 = '2026-12-13T10:00:00.000Z'
const T2 = '2026-12-13T11:00:00.000Z'
const big = { ...DEFAULT_TEXT_SETTINGS, fontSize: 24, bg: 'black' as const }

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-13T12:00:00.000Z') })
  localStorage.clear()
  // Module-level store and timers: a fresh module per test.
  vi.resetModules()
  mod = await import('@/components/reader/readerSettings')
  fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    // Echo: the server keeps what it was sent.
    return new Response(String(init.body), { status: 200, headers: { 'content-type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const bodies = () => fetchMock.mock.calls.map(([url, init]) => [url, init.method, JSON.parse(String(init.body))])
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')

function Text({ account, loggedIn = true }: { account: ReaderSettings | null; loggedIn?: boolean }) {
  const [s, update] = mod.useTextSettings(account, loggedIn)
  return <button type="button" onClick={() => update({ fontSize: s.fontSize + 1 })}>{`${s.fontSize} ${s.bg}`}</button>
}
function Comic({ account }: { account: ReaderSettings | null }) {
  const [s, update] = mod.useComicSettings(account, true)
  return <button type="button" onClick={() => update({ mode: 'page' })}>{`${s.mode} ${s.direction}`}</button>
}
const flush = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(1000) }) }

describe('đồng bộ cài đặt đọc', () => {
  it('tài khoản mới hơn máy: render server và lần render đầu đều là bản tài khoản, máy ghi theo, không gửi', async () => {
    localStorage.setItem(mod.TEXT_SETTINGS_KEY, JSON.stringify({ ...DEFAULT_TEXT_SETTINGS, fontSize: 15, updatedAt: T1 }))
    const account: ReaderSettings = { text: big, updatedAt: T2 }
    expect(renderToString(<Text account={account} />)).toContain('24 black')
    render(<Text account={account} />)
    expect(screen.getByRole('button')).toHaveTextContent('24 black')
    expect(stored(mod.TEXT_SETTINGS_KEY)).toEqual({ ...big, updatedAt: T2 })
    await flush()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('máy mới hơn (sửa lúc mất mạng): hiện bản máy và gửi lên một lần sau 1 giây', async () => {
    localStorage.setItem(mod.COMIC_SETTINGS_KEY, JSON.stringify({ ...DEFAULT_COMIC_SETTINGS, mode: 'page', direction: 'rtl', updatedAt: T2 }))
    render(<Comic account={{ comic: DEFAULT_COMIC_SETTINGS, updatedAt: T1 }} />)
    expect(screen.getByRole('button')).toHaveTextContent('page rtl')
    await act(async () => { await vi.advanceTimersByTimeAsync(999) })
    expect(fetchMock).not.toHaveBeenCalled()
    await flush()
    expect(bodies()).toEqual([['/api/v1/me/reader-settings', 'PUT', { comic: { ...DEFAULT_COMIC_SETTINGS, mode: 'page', direction: 'rtl' }, updatedAt: T2 }]])
  })

  it('đổi liên tiếp thì chỉ gửi một lần với giá trị cuối; bản đổi mới hơn bản tài khoản', async () => {
    render(<Text account={{ text: DEFAULT_TEXT_SETTINGS, updatedAt: T1 }} />)
    for (let i = 0; i < 3; i++) {
      act(() => { screen.getByRole('button').click() })
      await act(async () => { await vi.advanceTimersByTimeAsync(300) })
    }
    expect(screen.getByRole('button')).toHaveTextContent('21 paper')
    expect(fetchMock).not.toHaveBeenCalled()
    await flush()
    expect(bodies()).toEqual([['/api/v1/me/reader-settings', 'PUT', { text: { ...DEFAULT_TEXT_SETTINGS, fontSize: 21 }, updatedAt: '2026-12-13T12:00:00.600Z' }]])
  })

  it('máy đi sau đồng hồ server: bản đổi vẫn thắng bản tài khoản đang hiện', async () => {
    const ahead = '2026-12-13T12:00:05.000Z'
    render(<Text account={{ text: big, updatedAt: ahead }} />)
    act(() => { screen.getByRole('button').click() })
    expect(screen.getByRole('button')).toHaveTextContent('25 black')
    await flush()
    expect(Date.parse(bodies()[0][2].updatedAt)).toBeGreaterThan(Date.parse(ahead))
  })

  it('bản máy cũ không có updatedAt: tài khoản trống thì vẫn dùng bản máy nhưng không gửi lên', async () => {
    localStorage.setItem(mod.COMIC_SETTINGS_KEY, JSON.stringify({ mode: 'page' }))
    render(<Comic account={null} />)
    expect(screen.getByRole('button')).toHaveTextContent('page ltr')
    await flush()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('khách: chỉ lưu trên máy, không gọi API', async () => {
    render(<Text account={null} loggedIn={false} />)
    act(() => { screen.getByRole('button').click() })
    await flush()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(stored(mod.TEXT_SETTINGS_KEY)).toMatchObject({ fontSize: 19 })
  })

  it('server trả bản mới hơn (máy khác vừa sửa): máy theo bản đó', async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ text: big, updatedAt: '2026-12-13T12:30:00.000Z' }), { status: 200, headers: { 'content-type': 'application/json' } }))
    render(<Text account={null} />)
    act(() => { screen.getByRole('button').click() })
    await flush()
    expect(screen.getByRole('button')).toHaveTextContent('24 black')
    expect(stored(mod.TEXT_SETTINGS_KEY)).toEqual({ ...big, updatedAt: '2026-12-13T12:30:00.000Z' })
  })

  it('mỗi loại so theo giờ sửa của riêng nó: bản chữ sửa sau bản chữ tài khoản vẫn thắng dù truyện tranh vừa sửa', async () => {
    const mid = '2026-12-13T10:30:00.000Z'
    localStorage.setItem(mod.TEXT_SETTINGS_KEY, JSON.stringify({ ...DEFAULT_TEXT_SETTINGS, fontSize: 15, updatedAt: mid }))
    const account: ReaderSettings = { text: big, comic: DEFAULT_COMIC_SETTINGS, updatedAt: T2, textUpdatedAt: T1, comicUpdatedAt: T2 }
    render(<Text account={account} />)
    expect(screen.getByRole('button')).toHaveTextContent('15 paper')
    await flush()
    expect(bodies()).toEqual([['/api/v1/me/reader-settings', 'PUT', { text: { ...DEFAULT_TEXT_SETTINGS, fontSize: 15 }, updatedAt: mid }]])
  })

  it('lỗi mạng: giữ bản máy, lần mở sau gửi lại', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    const { unmount } = render(<Text account={null} />)
    act(() => { screen.getByRole('button').click() })
    await flush()
    expect(screen.getByRole('button')).toHaveTextContent('19 paper')
    unmount()
    render(<Text account={null} />)
    await flush()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(bodies()[1][2]).toMatchObject({ text: { fontSize: 19 } })
  })
})
