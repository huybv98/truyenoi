import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ListenSessionProvider, useListenSession, type NowPlaying, type Session } from '@/components/listen/ListenSession'
import { MiniPlayer } from '@/components/listen/MiniPlayer'
import { useBottomChrome } from '@/lib/use-bottom-chrome'

let pathname = '/'
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => pathname }))
vi.mock('@/components/story/Cover', () => ({ Cover: () => null }))

const play = vi.fn(async () => {})
const pause = vi.fn()
let height = 0
let observed: (() => void)[] = []
beforeEach(() => {
  pathname = '/'; play.mockClear(); pause.mockClear(); height = 0; observed = []
  HTMLMediaElement.prototype.play = play; HTMLMediaElement.prototype.pause = pause; HTMLMediaElement.prototype.load = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })))
  vi.stubGlobal('ResizeObserver', class { constructor(private cb: () => void) {} observe() { observed.push(this.cb); this.cb() } unobserve() {} disconnect() {} })
  HTMLElement.prototype.getBoundingClientRect = function () { return { height } as DOMRect }
})
afterEach(() => { vi.unstubAllGlobals(); document.documentElement.style.cssText = '' })

const np = (slug: string, n: number): NowPlaying => ({
  slug, storyTitle: 'Kiếm Tâm', coverUrl: '/c.jpg', total: 10, n, chapterTitle: 'C', prevN: null, nextN: n + 1, isLoggedIn: false,
  audio: { n, url: `/${slug}${n}.mp3`, durationSec: 60, sizeBytes: 1, narrator: 'N' },
})

function Probe({ sink }: { sink: (s: Session) => void }) { sink(useListenSession()); return null }
function setup() {
  const ref: { s: Session | null } = { s: null }
  const sink = (s: Session) => { ref.s = s }
  const r = render(<ListenSessionProvider><Probe sink={sink} /><MiniPlayer /></ListenSessionProvider>)
  const rerender = () => r.rerender(<ListenSessionProvider><Probe sink={sink} /><MiniPlayer /></ListenSessionProvider>)
  return { ...r, rerender, s: () => ref.s!, audio: () => r.container.querySelector('audio')! }
}
const bar = () => screen.queryByRole('region', { name: 'Trình phát nhỏ' })

it('ẩn khi chưa nghe gì', () => {
  setup()
  expect(bar()).toBeNull()
})

it('ẩn trên màn nghe và trang đăng nhập, hiện ở các trang khác', () => {
  const { s, rerender } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  for (const p of ['/', '/tac-gia', '/quan-tri', '/thong-tin/lien-he', '/truyen/A/chuong/1']) {
    pathname = p; rerender()
    expect(bar(), p).not.toBeNull()
  }
  pathname = '/truyen/A/nghe/2'; rerender()
  expect(bar()).toBeNull()
})

it('ẩn trên trang đăng nhập', () => {
  const { s, rerender } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  pathname = '/dang-nhap'; rerender()
  expect(bar()).toBeNull()
})

// The refused listen page has no player of its own, so it renders this one (read-too-fast-page.test.tsx).
it('trang nghe bị chặn vì đọc quá nhanh: có đúng một thanh nhỏ, và rời trang đó cũng vậy', () => {
  const ref: { s: Session | null } = { s: null }
  const sink = (s: Session) => { ref.s = s }
  const tree = <ListenSessionProvider><Probe sink={sink} /><MiniPlayer onListenPath /><MiniPlayer /></ListenSessionProvider>
  const { rerender } = render(tree)
  act(() => ref.s!.start(np('A', 2), { startSec: 0 }))
  for (const p of ['/truyen/A/nghe/5', '/truyen/A', '/truyen/A/nghe/5']) {
    pathname = p
    rerender(<ListenSessionProvider><Probe sink={sink} /><MiniPlayer onListenPath /><MiniPlayer /></ListenSessionProvider>)
    expect(screen.getAllByRole('region', { name: 'Trình phát nhỏ' }), p).toHaveLength(1)
  }
  fireEvent.click(screen.getByRole('button', { name: 'Đóng trình phát' }))
  expect(pause).toHaveBeenCalled()
  expect(bar()).toBeNull()
})

it('hiện tên truyện, chương, nút và link mở màn nghe', () => {
  const { s } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  expect(screen.getByText('Kiếm Tâm')).toBeTruthy()
  expect(screen.getByText('Chương 2: C')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Mở màn nghe' }).getAttribute('href')).toBe('/truyen/A/nghe/2')
  for (const name of ['Lùi 15 giây', 'Phát', 'Đóng trình phát']) expect(screen.getByRole('button', { name })).toBeTruthy()
})

it('nút Phát gọi play, Lùi 15 giây tua lùi, Đóng xoá phiên', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
  expect(play).toHaveBeenCalled()
  act(() => s().seek(40))
  fireEvent.click(screen.getByRole('button', { name: 'Lùi 15 giây' }))
  expect(audio().currentTime).toBe(25)
  act(() => { audio().dispatchEvent(new Event('play')) })
  expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Đóng trình phát' }))
  expect(pause).toHaveBeenCalled()
  expect(bar()).toBeNull()
})

it('đang tải, lỗi phát và lỗi tải chương sau đều được báo', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  act(() => { audio().dispatchEvent(new Event('waiting')) })
  expect(screen.getByRole('status').textContent).toBe('Đang tải…')
  act(() => { audio().dispatchEvent(new Event('error')) })
  expect(screen.getByRole('alert').textContent).toBe('Không phát được audio')
})

it('đóng rồi mở phiên mới thì không sót lỗi cũ', () => {
  const { s, audio } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  act(() => { audio().dispatchEvent(new Event('error')) })
  act(() => s().close())
  act(() => s().start(np('B', 1), { startSec: 0 }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('Chương 1: C')).toBeTruthy()
})

it('thanh nhỏ khai báo chiều cao của nó qua --mini-player-h', () => {
  height = 72
  const { s } = setup()
  act(() => s().start(np('A', 2), { startSec: 0 }))
  expect(document.documentElement.style.getPropertyValue('--mini-player-h')).toBe('72px')
  act(() => s().close())
  expect(document.documentElement.style.getPropertyValue('--mini-player-h')).toBe('')
})

function Chrome() { const ref = useRef<HTMLDivElement>(null); useBottomChrome(ref); return <div ref={ref} /> }

it('useBottomChrome đặt --bottom-chrome theo chiều cao, gỡ khi unmount hoặc ẩn', () => {
  height = 64
  const { unmount } = render(<Chrome />)
  expect(document.documentElement.style.getPropertyValue('--bottom-chrome')).toBe('64px')
  height = 0; act(() => observed.forEach((cb) => cb()))
  expect(document.documentElement.style.getPropertyValue('--bottom-chrome')).toBe('')
  height = 64; act(() => observed.forEach((cb) => cb()))
  unmount()
  expect(document.documentElement.style.getPropertyValue('--bottom-chrome')).toBe('')
})
