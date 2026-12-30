import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isAuthPath, isListenPath, ListenSessionProvider, useListenSession, type NowPlaying, type Session } from '@/components/listen/ListenSession'

const replace = vi.fn()
let pathname = '/truyen/A/nghe/2'
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => pathname }))

const play = vi.fn(async () => {})
const pause = vi.fn()
const load = vi.fn()
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(null, { status: 204 }))
beforeEach(() => {
  vi.useFakeTimers(); pathname = '/truyen/A/nghe/2'
  for (const f of [replace, play, pause, load, fetchMock]) f.mockClear()
  HTMLMediaElement.prototype.play = play; HTMLMediaElement.prototype.pause = pause; HTMLMediaElement.prototype.load = load
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

export const np = (slug: string, n: number, o: Partial<NowPlaying> = {}): NowPlaying => ({
  slug, storyTitle: 'T', coverUrl: '/c.jpg', total: 10, n, chapterTitle: 'C', prevN: null, nextN: n + 1, isLoggedIn: true,
  audio: { n, url: `/${slug}${n}.mp3`, durationSec: 60, sizeBytes: 1, narrator: 'N' }, ...o,
})

// Exposes the live session to the test; the provider is the unit under test.
function setup() {
  const ref: { s: Session | null } = { s: null }
  function Probe() { ref.s = useListenSession(); return null }
  const r = render(<ListenSessionProvider><Probe /></ListenSessionProvider>)
  return { ...r, s: () => ref.s!, audio: () => r.container.querySelector('audio')! }
}

const puts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')

it('start lại đúng chương đang phát thì không load lại, không tua', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 5 }))
  audio().currentTime = 40
  act(() => s().start(np('A', 2), { startSec: 5 }))
  expect(load).toHaveBeenCalledTimes(1)
  expect(audio().currentTime).toBe(40)
})

it('đổi sang truyện khác (cùng số chương) thì lưu vị trí truyện cũ trước khi nạp truyện mới', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 30
  act(() => { audio().dispatchEvent(new Event('timeupdate')) })
  const loadsBefore = load.mock.calls.length
  act(() => s().start(np('B', 2), { startSec: 0 }))
  const put = puts()
  expect(put).toHaveLength(1)
  expect(put[0][0]).toBe('/api/v1/me/progress/A')
  expect(JSON.parse(String(put[0][1]?.body))).toEqual({ mode: 'listen', n: 2, positionSec: 30 })
  expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(load.mock.invocationCallOrder[loadsBefore])
  expect(audio().getAttribute('src')).toBe('/B2.mp3')
})

it('toggle phát rồi dừng', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  act(() => s().toggle())
  expect(play).toHaveBeenCalledTimes(1)
  Object.defineProperty(audio(), 'paused', { configurable: true, get: () => false })
  act(() => s().toggle())
  expect(pause).toHaveBeenCalled()
})

it('seek kẹp trong [0, durationSec]', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  act(() => s().seek(-5))
  expect(audio().currentTime).toBe(0)
  act(() => s().seek(999))
  expect(audio().currentTime).toBe(60)
  expect(s().time).toBe(60)
})

it('close tạm dừng, lưu vị trí và xoá phiên', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 12
  act(() => { audio().dispatchEvent(new Event('timeupdate')) })
  act(() => s().close())
  expect(pause).toHaveBeenCalled()
  expect(puts()).toHaveLength(1)
  expect(s().nowPlaying).toBeNull()
})

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const gets = () => fetchMock.mock.calls.filter(([, init]) => !init?.method || init.method === 'GET')
const next3 = { n: 3, url: '/a3.mp3', durationSec: 60, sizeBytes: 1, narrator: 'N', title: 'C3', prevN: 2, nextN: 5 }

it('hết chương khi không ở màn nghe thì tải chương sau qua API và phát tại chỗ', async () => {
  pathname = '/'
  fetchMock.mockImplementation(async (u) => (String(u).endsWith('/audio') ? json(next3) : new Response(null, { status: 204 })))
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  expect(gets()[0][0]).toBe('/api/v1/stories/A/chapters/3/audio')
  expect(s().nowPlaying).toMatchObject({ n: 3, chapterTitle: 'C3', prevN: 2, nextN: 5 })
  expect(audio().getAttribute('src')).toBe('/a3.mp3')
  expect(play).toHaveBeenCalled()
  expect(replace).not.toHaveBeenCalled()
  fetchMock.mockReset(); fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
})

it('hết chương khi đang ở màn nghe của truyện đó thì vẫn chuyển trang như cũ', async () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  expect(replace).toHaveBeenCalledWith('/truyen/A/nghe/3')
  expect(gets()).toHaveLength(0)
})

it('nextN null hoặc hẹn giờ Hết chương thì dừng, không gọi API', async () => {
  pathname = '/'
  const { s, audio } = setup()
  act(() => s().start(np('A', 2, { nextN: null }), { startSec: 0 }))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  act(() => s().start(np('B', 2), { startSec: 0 }))
  act(() => s().setTimer('chapter'))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  expect(gets()).toHaveLength(0)
  expect(replace).not.toHaveBeenCalled()
})

it('tải chương sau lỗi thì dừng, báo nextError, không thử lại', async () => {
  pathname = '/'
  fetchMock.mockImplementation(async (u) => (String(u).endsWith('/audio') ? json({ error: { code: 'RATE_LIMITED', message: 'x' } }, 429) : new Response(null, { status: 204 })))
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  await act(async () => { vi.advanceTimersByTime(60_000) })
  expect(s().nextError).toBe(true)
  expect(gets()).toHaveLength(1)
  expect(s().nowPlaying?.n).toBe(2)
  act(() => s().start(np('B', 1), { startSec: 0 }))
  expect(s().nextError).toBe(false)
  fetchMock.mockReset(); fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
})

it('vào trang đăng nhập thì dừng và xoá phiên', () => {
  pathname = '/'
  const { s, rerender } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  pathname = '/dang-nhap'
  rerender(<ListenSessionProvider><span /></ListenSessionProvider>)
  expect(pause).toHaveBeenCalled()
})

// Android Chrome keeps its media notification while the element holds a file.
it('đóng trình phát thì nhả file sau khi lưu vị trí; mở lại đúng chương đó vẫn nạp, và vị trí không bị ghi về 0', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 12
  act(() => { audio().dispatchEvent(new Event('timeupdate')) })
  act(() => s().close())
  expect(audio().hasAttribute('src')).toBe(false)
  expect(load).toHaveBeenCalledTimes(2)
  expect(JSON.parse(String(puts()[0][1]?.body))).toMatchObject({ n: 2, positionSec: 12 })
  expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(load.mock.invocationCallOrder[1])
  // Letting go of a file puts the position back to 0, and the browser may say so.
  audio().currentTime = 0
  act(() => { audio().dispatchEvent(new Event('timeupdate')) })
  act(() => s().start(np('A', 2), { startSec: 12 }))
  expect(audio().getAttribute('src')).toBe('/A2.mp3')
  expect(load).toHaveBeenCalledTimes(3)
  expect(s().failed).toBe(false)
  act(() => { window.dispatchEvent(new Event('pagehide')) })
  expect(puts()).toHaveLength(1)
})
// The listen screen stays open when the lock screen's stop button closes the session.
it('dừng hẳn từ màn hình khóa khi màn nghe đang mở: nút Phát nạp lại và phát tiếp từ chỗ đó', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 12
  act(() => s().close())
  audio().currentTime = 0
  play.mockClear()
  act(() => s().toggle())
  expect(s().nowPlaying?.n).toBe(2)
  expect(audio().getAttribute('src')).toBe('/A2.mp3')
  expect(play).toHaveBeenCalledOnce()
  act(() => { audio().dispatchEvent(new Event('loadedmetadata')) })
  expect(audio().currentTime).toBe(12)
})
it('vào trang đăng nhập thì cũng lưu vị trí rồi nhả file', () => {
  pathname = '/'
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 12
  act(() => { audio().dispatchEvent(new Event('play')); audio().dispatchEvent(new Event('timeupdate')) })
  pathname = '/dang-nhap'
  act(() => s().setRate(1.25))
  expect(s().nowPlaying).toBeNull()
  expect(s().playing).toBe(false)
  expect(audio().hasAttribute('src')).toBe(false)
  expect(JSON.parse(String(puts()[0][1]?.body))).toMatchObject({ n: 2, positionSec: 12 })
  expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(load.mock.invocationCallOrder[1])
})

it('rời màn nghe sang trang khác vẫn phát (provider sống ở root)', () => {
  const { s, rerender } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  pause.mockClear()
  pathname = '/'
  rerender(<ListenSessionProvider><span /></ListenSessionProvider>)
  expect(pause).not.toHaveBeenCalled()
})

it('ẩn tab khi đang ở trang khác vẫn gửi vị trí với keepalive', () => {
  pathname = '/'
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  audio().currentTime = 20
  act(() => { audio().dispatchEvent(new Event('timeupdate')) })
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  expect(puts().at(-1)?.[1]?.keepalive).toBe(true)
})

it('isListenPath và isAuthPath', () => {
  expect(isListenPath('/truyen/a/nghe/3')).toBe(true)
  expect(isListenPath('/truyen/a/chuong/3')).toBe(false)
  expect(isAuthPath('/dang-nhap')).toBe(true)
  expect(isAuthPath('/dat-lai-mat-khau')).toBe(true)
  expect(isAuthPath('/')).toBe(false)
})

it('đóng khi đang tải chương sau thì ý định tự phát không lọt sang truyện khác cùng số chương', async () => {
  pathname = '/'
  let resolve: (r: Response) => void = () => {}
  fetchMock.mockImplementation(async (u) => (String(u).endsWith('/audio') ? new Promise<Response>((r) => { resolve = r }) : new Response(null, { status: 204 })))
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  await act(async () => { audio().dispatchEvent(new Event('ended')) })
  act(() => s().close())
  await act(async () => { resolve(json(next3)) })
  play.mockClear()
  act(() => s().start(np('B', 3), { startSec: 0 }))
  expect(play).not.toHaveBeenCalled()
  fetchMock.mockReset(); fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
})

// Chapter 2 ends away from the listen screen; the answer about chapter 3 waits until the test gives it.
async function endAway() {
  pathname = '/'
  let answer: (r: Response) => void = () => {}
  fetchMock.mockImplementation(async (u) => (String(u).endsWith('/audio') ? new Promise<Response>((r) => { answer = r }) : new Response(null, { status: 204 })))
  const session = setup()
  act(() => session.s().start(np('A', 2), { startSec: 0 }))
  await act(async () => { session.audio().dispatchEvent(new Event('ended')) })
  fetchMock.mockReset(); fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
  return { ...session, answer: (r: Response) => act(async () => { answer(r) }) }
}
// What the listen screen does when it opens: the same chapter, in an object of its own.
const openScreen = (s: () => Session, n: number) => { pathname = `/truyen/A/nghe/${n}`; act(() => s().start(np('A', n), { startSec: 0 })) }

it('mở màn nghe của chương vừa hết trước khi có chương sau: trang đi theo và chương sau tự phát', async () => {
  const { s, answer } = await endAway()
  openScreen(s, 2)
  await answer(json(next3))
  expect(replace).toHaveBeenCalledExactlyOnceWith('/truyen/A/nghe/3')
  expect(s().nowPlaying?.n).toBe(2)
  expect(play).not.toHaveBeenCalled()
  openScreen(s, 3)
  expect(play).toHaveBeenCalledOnce()
})
it('mở màn nghe rồi lại rời đi trước khi có chương sau: phát tại chỗ', async () => {
  const { s, audio, answer } = await endAway()
  openScreen(s, 2)
  pathname = '/'; act(() => s().setRate(1.25))
  await answer(json(next3))
  expect(replace).not.toHaveBeenCalled()
  expect(audio().getAttribute('src')).toBe('/a3.mp3')
  expect(play).toHaveBeenCalledOnce()
})
it('mở màn nghe của chương vừa hết mà chương sau lỗi: báo lỗi, bỏ ý định tự phát', async () => {
  const { s, answer } = await endAway()
  openScreen(s, 2)
  await answer(json({ error: { code: 'RATE_LIMITED', message: 'x' } }, 429))
  expect(s().nextError).toBe(true)
  expect(s().autoplayRef.current).toBeNull()
})
it('đóng rồi mở lại đúng chương đó trước khi có chương sau: không bị đẩy sang chương sau', async () => {
  const { s, answer } = await endAway()
  act(() => s().close())
  openScreen(s, 2)
  await answer(json(next3))
  expect(replace).not.toHaveBeenCalled()
  expect(s().nowPlaying?.n).toBe(2)
})

it('đóng trình phát thì tắt hẹn giờ, không dừng truyện nghe sau đó', () => {
  const { s } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  act(() => s().setTimer(15))
  act(() => s().close())
  expect(s().timer).toBe('off')
  act(() => s().start(np('B', 1), { startSec: 0 }))
  pause.mockClear()
  act(() => { vi.advanceTimersByTime(15 * 60_000) })
  expect(pause).not.toHaveBeenCalled()
})
