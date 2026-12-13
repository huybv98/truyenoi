import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ComicPager, pageStep } from '@/components/reader/ComicPager'
import { clampPan, zoomAt } from '@/components/reader/usePageGestures'
import { DEFAULT_COMIC_SETTINGS, type ComicSettings } from '@/components/reader/readerSettings'
import type { Chapter } from '@/lib/api/types'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

type ComicChapter = Extract<Chapter, { kind: 'comic' }>
const ch = (n: number, prevN: number | null, nextN: number | null): ComicChapter => ({
  kind: 'comic', story: { slug: 's', title: 'T', type: 'comic', chapterCount: 3 }, n, title: `t${n}`, prevN, nextN, commentCount: 0,
  pages: [1, 2, 3].map((i) => ({ url: `/c${n}p${i}.svg`, width: 360, height: 480 })),
})
const shell = { backHref: '/truyen/s', tools: [], panels: null, bg: 'black', fg: 'white' }
const pager = (chapter: ComicChapter, s: Partial<ComicSettings> = {}) =>
  <ComicPager slug="s" chapter={chapter} total={3} settings={{ ...DEFAULT_COMIC_SETTINGS, mode: 'page', quality: 'save', ...s }} shell={shell} />
const key = (k: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key: k, ...init })

beforeEach(() => {
  push.mockClear()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width'), media: q, addEventListener() {}, removeEventListener() {} }))
  // Radix Slider measures its thumb.
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => vi.unstubAllGlobals())

describe('pageStep', () => {
  it('mũi tên theo hướng đọc, PageUp/PageDown/Space không đổi', () => {
    expect(pageStep('ArrowRight', false, false)).toBe(1)
    expect(pageStep('ArrowLeft', false, false)).toBe(-1)
    expect(pageStep('ArrowRight', false, true)).toBe(-1)
    expect(pageStep('ArrowLeft', false, true)).toBe(1)
    for (const rtl of [false, true]) {
      expect(pageStep('PageDown', false, rtl)).toBe(1)
      expect(pageStep(' ', false, rtl)).toBe(1)
      expect(pageStep('PageUp', false, rtl)).toBe(-1)
      expect(pageStep(' ', true, rtl)).toBe(-1)
    }
    expect(pageStep('a', false, false)).toBe(0)
  })
})

describe('ComicPager', () => {
  it('phím lật trang, phải sang trái thì ← là trang sau', () => {
    const { rerender } = render(pager(ch(2, 1, 3)))
    expect(screen.getAllByText('Trang 1 / 3').length).toBeGreaterThan(0)
    key('ArrowRight')
    expect(screen.getByRole('img', { name: 'Chương 2, trang 2' })).toBeInTheDocument()
    rerender(pager(ch(2, 1, 3), { direction: 'rtl' }))
    key('ArrowLeft')
    expect(screen.getByRole('img', { name: 'Chương 2, trang 3' })).toBeInTheDocument()
  })
  it('phím trong ô nhập hoặc có Ctrl thì không lật', () => {
    render(<>{pager(ch(2, 1, 3))}<input aria-label="ô" /></>)
    fireEvent.keyDown(screen.getByLabelText('ô'), { key: 'ArrowRight' })
    key('ArrowRight', { ctrlKey: true })
    expect(screen.getByRole('img', { name: 'Chương 2, trang 1' })).toBeInTheDocument()
  })
  it('qua trang cuối sang chương sau', () => {
    render(pager(ch(2, 1, 3)))
    for (let i = 0; i < 3; i++) key('PageDown')
    expect(push).toHaveBeenCalledWith('/truyen/s/chuong/3')
  })
  it('lùi khỏi trang đầu về chương trước, mở ở trang cuối', () => {
    const { unmount } = render(pager(ch(2, 1, 3)))
    fireEvent.click(screen.getByRole('button', { name: 'Trang trước' }))
    expect(push).toHaveBeenCalledWith('/truyen/s/chuong/1')
    unmount()
    render(pager(ch(1, null, 2)))
    expect(screen.getByRole('img', { name: 'Chương 1, trang 3' })).toBeInTheDocument()
  })
  it('chương mới nhất: lật tiếp thì báo đã hết', () => {
    render(pager(ch(3, 2, null)))
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
    expect(push).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Bạn đã đọc tới chương mới nhất')
  })
  it('tải trước 2 trang kế tiếp', () => {
    const { container } = render(pager(ch(2, 1, 3)))
    expect([...container.querySelectorAll('img[hidden]')].map((i) => i.getAttribute('src'))).toEqual(['/c2p2.svg', '/c2p3.svg'])
  })
})

describe('zoomAt và clampPan', () => {
  const W = 300, H = 400
  it('giữ điểm neo đứng yên', () => {
    const z = zoomAt({ s: 1, x: 0, y: 0 }, 2, 100, 100, W, H)
    expect(z).toEqual({ s: 2, x: -100, y: -100 })
    // The content point under (100, 100) is still (100 - x) / s = 100.
    const z2 = zoomAt(z, 3, 100, 100, W, H)
    expect((100 - z2.x) / z2.s).toBeCloseTo(100)
  })
  it('kẹp trong 1–4×, về 1× thì về gốc', () => {
    expect(zoomAt({ s: 1, x: 0, y: 0 }, 9, 0, 0, W, H).s).toBe(4)
    const back = zoomAt({ s: 2, x: -100, y: -100 }, 0.5, 50, 50, W, H)
    expect(back.s).toBe(1)
    expect(Math.abs(back.x) + Math.abs(back.y)).toBe(0)
  })
  it('không kéo ảnh ra ngoài khung', () => {
    expect(clampPan({ s: 2, x: 50, y: -999 }, W, H)).toEqual({ s: 2, x: 0, y: -400 })
  })
})

describe('ComicPager zoom', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 400, right: 300, bottom: 400, x: 0, y: 0, toJSON() {} })
  })
  afterEach(() => vi.restoreAllMocks())
  const zoomBox = () => screen.getByTestId('comic-zoom')
  const ptr = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', id: number, x: number, y = 200) =>
    fireEvent[type](screen.getByTestId('comic-pager'), { pointerId: id, isPrimary: id === 1, clientX: x, clientY: y })

  it('chụm hai ngón phóng to, đang phóng thì vuốt không lật trang, đổi trang về 1×', () => {
    render(pager(ch(2, 1, 3)))
    ptr('pointerDown', 1, 100); ptr('pointerDown', 2, 200)
    ptr('pointerMove', 1, 50); ptr('pointerMove', 2, 250)
    ptr('pointerUp', 1, 50); ptr('pointerUp', 2, 250)
    expect(zoomBox().style.transform).toMatch(/scale\(2\)/)
    ptr('pointerDown', 1, 250); ptr('pointerMove', 1, 50); ptr('pointerUp', 1, 50)
    expect(screen.getByRole('img', { name: 'Chương 2, trang 1' })).toBeInTheDocument()
    key('ArrowRight')
    expect(zoomBox().style.transform).toBe('')
  })
  it('chạm đúp phóng 2× rồi thu về, chạm đơn lật trang sau một nhịp', () => {
    vi.useFakeTimers()
    try {
      render(pager(ch(2, 1, 3)))
      const tap = (x: number) => { ptr('pointerDown', 1, x); ptr('pointerUp', 1, x) }
      const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
      tap(150); wait(100); tap(150)
      expect(zoomBox().style.transform).toMatch(/scale\(2\)/)
      wait(1000); tap(150); wait(100); tap(150)
      expect(zoomBox().style.transform).toBe('')
      wait(1000); tap(280)
      expect(screen.getByRole('img', { name: 'Chương 2, trang 1' })).toBeInTheDocument()
      wait(300)
      expect(screen.getByRole('img', { name: 'Chương 2, trang 2' })).toBeInTheDocument()
    } finally { vi.useRealTimers() }
  })
  it('Ctrl + con lăn phóng to', () => {
    render(pager(ch(2, 1, 3)))
    fireEvent.wheel(screen.getByTestId('comic-pager'), { ctrlKey: true, deltaY: -200, clientX: 150, clientY: 200 })
    expect(zoomBox().style.transform).toMatch(/scale\(/)
  })
})
