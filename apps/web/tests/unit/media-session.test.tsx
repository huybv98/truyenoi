import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { NowPlaying, Session } from '@/components/listen/ListenSession'
import { useMediaSession } from '@/components/listen/useMediaSession'

type Handler = ((d: MediaSessionActionDetails) => void) | null
let handlers: Record<string, Handler>
let ms: { metadata: unknown; playbackState: string; setActionHandler: (a: string, h: Handler) => void; setPositionState: ReturnType<typeof vi.fn> }
beforeEach(() => {
  handlers = {}
  ms = { metadata: null, playbackState: 'none', setActionHandler: (a, h) => { handlers[a] = h }, setPositionState: vi.fn() }
  Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: ms })
  vi.stubGlobal('MediaMetadata', class { constructor(init: object) { Object.assign(this, init) } })
})

const np: NowPlaying = {
  slug: 'A', storyTitle: 'T', coverUrl: '/c.jpg', total: 10, n: 2, chapterTitle: 'C', prevN: 1, nextN: 3, isLoggedIn: true,
  audio: { n: 2, url: '/a.mp3', durationSec: 60, sizeBytes: 1, narrator: 'N' },
}
const session = (o: Partial<Session> = {}): Session => ({
  audioRef: { current: null }, nowPlaying: np, playing: false, time: 10, buffering: false, failed: false, nextError: false,
  rate: 1, setRate: vi.fn(), timer: 'off', setTimer: vi.fn(), autoplayRef: { current: null },
  start: vi.fn(), seek: vi.fn(), toggle: vi.fn(), close: vi.fn(), goChapter: vi.fn(), ...o,
})
const call = (a: string, d: Partial<MediaSessionActionDetails> = {}) => handlers[a]!({ action: a as MediaSessionAction, ...d })

it('đặt metadata: chương, truyện, album, bìa', () => {
  renderHook(() => useMediaSession(session()))
  expect(ms.metadata).toMatchObject({ title: 'Chương 2: C', artist: 'T', album: 'Truyện Ơi', artwork: [{ src: '/c.jpg' }] })
})

it('đăng ký đủ hành động và mỗi hành động gọi đúng việc', () => {
  const s = session()
  renderHook(() => useMediaSession(s))
  for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack', 'stop']) expect(handlers[a], a).toBeTypeOf('function')
  call('seekbackward'); expect(s.seek).toHaveBeenLastCalledWith(-5)
  call('seekforward', { seekOffset: 30 }); expect(s.seek).toHaveBeenLastCalledWith(40)
  call('seekto', { seekTime: 12 }); expect(s.seek).toHaveBeenLastCalledWith(12)
  call('nexttrack'); expect(s.goChapter).toHaveBeenLastCalledWith(3, true)
  call('previoustrack'); expect(s.goChapter).toHaveBeenLastCalledWith(1, true)
  call('stop'); expect(s.close).toHaveBeenCalled()
})

it('không có chương trước hoặc sau thì màn hình khóa không có nút đó; sang chương có thì nút trở lại', () => {
  const { rerender } = renderHook((p: Session) => useMediaSession(p), { initialProps: session({ nowPlaying: { ...np, prevN: null } }) })
  expect(handlers.previoustrack).toBeNull()
  expect(handlers.nexttrack).toBeTypeOf('function')
  rerender(session({ nowPlaying: { ...np, n: 3, nextN: null } }))
  expect(handlers.previoustrack).toBeTypeOf('function')
  expect(handlers.nexttrack).toBeNull()
})

it('playbackState theo playing, setPositionState có thời lượng, vị trí, tốc độ', () => {
  const { rerender } = renderHook((p: Session) => useMediaSession(p), { initialProps: session() })
  expect(ms.playbackState).toBe('paused')
  expect(ms.setPositionState).toHaveBeenLastCalledWith({ duration: 60, position: 10, playbackRate: 1 })
  rerender(session({ playing: true, rate: 1.5 }))
  expect(ms.playbackState).toBe('playing')
  expect(ms.setPositionState).toHaveBeenLastCalledWith({ duration: 60, position: 10, playbackRate: 1.5 })
})

it('hết phiên thì gỡ handler và metadata', () => {
  const { rerender } = renderHook((p: Session) => useMediaSession(p), { initialProps: session() })
  rerender(session({ nowPlaying: null }))
  expect(handlers.play).toBeNull()
  expect(handlers.nexttrack).toBeNull()
  expect(ms.metadata).toBeNull()
})

it('trình duyệt không có mediaSession thì không lỗi', () => {
  Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: undefined })
  expect(() => renderHook(() => useMediaSession(session()))).not.toThrow()
})
