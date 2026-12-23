import { useEffect } from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useChapterChain } from '@/components/reader/useChapterChain'
import type { Chapter } from '@truyenoi/api/types'

const ch = (n: number): Chapter => ({ kind: 'text', story: { slug: 's', title: 'T', type: 'text', chapterCount: 50 }, n, title: 't', prevN: null, nextN: n + 1, commentCount: 0, paragraphs: ['a'] })
let signals: (AbortSignal | undefined)[] = []
type Chain = Pick<ReturnType<typeof useChapterChain>, 'chapters' | 'retry' | 'atEnd' | 'reset' | 'loading'>
let latest: Chain | null = null
let rootEl: HTMLElement | null = null

beforeEach(() => {
  signals = []; latest = null; rootEl = null
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    signals.push(init?.signal ?? undefined)
    return new Response(JSON.stringify(ch(Number(url.split('/').pop()))), { status: 200 })
  }))
})
afterEach(() => vi.unstubAllGlobals())

// Layout is faked: every section is 1000px tall and sits at index * 1000 - scrollTop inside the scroller.
function Probe() {
  const { chapters, retry, atEnd, reset, loading, sentinelRef } = useChapterChain('s', ch(1), 50, true)
  useEffect(() => { latest = { chapters, retry, atEnd, reset, loading } })
  return (
    <div data-reader-body ref={(el) => { rootEl = el }}>
      {chapters.map((c) => <section key={c.n} data-n={c.n} />)}
      <div ref={sentinelRef} />
    </div>
  )
}
function fakeLayout(root: HTMLElement) {
  let top = 0
  Object.defineProperty(root, 'scrollTop', { get: () => top, set: (v: number) => { top = v }, configurable: true })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const i = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0
    return { top: i * 1000 - top, bottom: 0, left: 0, right: 0, width: 0, height: 1000, x: 0, y: 0, toJSON() {} }
  })
}
const loadMore = async (times: number) => {
  for (let i = 0; i < times; i++) await act(async () => { await latest!.retry() })
}

it('giữ tối đa 5 chương trong DOM, bỏ chương cũ nhất ở đầu', async () => {
  render(<Probe />)
  await loadMore(7)
  expect(latest!.chapters.map((c) => c.n)).toEqual([4, 5, 6, 7, 8])
  expect(rootEl!.querySelectorAll('section')).toHaveLength(5)
  expect(latest!.atEnd).toBe(false)
})

it('bỏ chương ở đầu thì bù scrollTop đúng bằng chiều cao đã bỏ, nội dung đang đọc không nhảy', async () => {
  render(<Probe />)
  fakeLayout(rootEl!)
  await loadMore(4) // 1..5 mounted
  rootEl!.scrollTop = 4500 // reading chapter 5 at the top edge
  const topOf = (n: number) => rootEl!.querySelector(`section[data-n="${n}"]`)!.getBoundingClientRect().top
  const before = topOf(5)
  await loadMore(1) // chapter 1 is dropped
  expect(latest!.chapters.map((c) => c.n)).toEqual([2, 3, 4, 5, 6])
  expect(rootEl!.scrollTop).toBe(3500)
  expect(topOf(5)).toBe(before)
})

it('huỷ request đang bay khi unmount', async () => {
  const { unmount } = render(<Probe />)
  act(() => { void latest!.retry() })
  expect(signals[0]).toBeDefined()
  expect(signals[0]!.aborted).toBe(false)
  unmount()
  expect(signals[0]!.aborted).toBe(true)
})

it('reset (nhảy TOC về chương mở đầu): chỉ còn chương đầu, về đầu trang, huỷ request đang bay', async () => {
  render(<Probe />)
  fakeLayout(rootEl!)
  await loadMore(2)
  rootEl!.scrollTop = 2500
  act(() => { void latest!.retry() })
  const inflight = signals[signals.length - 1]!
  act(() => { latest!.reset() })
  expect(inflight.aborted).toBe(true)
  expect(latest!.chapters.map((c) => c.n)).toEqual([1])
  expect(rootEl!.scrollTop).toBe(0)
  await loadMore(1)
  expect(latest!.chapters.map((c) => c.n)).toEqual([1, 2])
})

it('reset rồi retry ngay: lần tải cũ đã bị huỷ kết thúc muộn không xoá pending hay tắt loading của lần tải mới', async () => {
  const waiting: ((r: Response) => void)[] = []
  const fetchMock = vi.fn(() => new Promise<Response>((res) => { waiting.push(res) }))
  vi.stubGlobal('fetch', fetchMock)
  render(<Probe />)
  act(() => { void latest!.retry() }) // A
  act(() => { latest!.reset() })
  act(() => { void latest!.retry() }) // B, same chapter
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await act(async () => { waiting[0](new Response(JSON.stringify(ch(2)), { status: 200 })) }) // A settles late
  expect(latest!.loading).toBe(true)
  act(() => { void latest!.retry() })
  expect(fetchMock).toHaveBeenCalledTimes(2) // no duplicate: B is still pending
  await act(async () => { waiting[1](new Response(JSON.stringify(ch(2)), { status: 200 })) })
  expect(latest!.loading).toBe(false)
  expect(latest!.chapters.map((c) => c.n)).toEqual([1, 2])
})

// Web has no sentinel (it shows ChapterEndNav instead), so reset must find the scroller another way.
it('reset trên web (không có sentinel): vẫn về đầu trang', () => {
  function WebProbe() {
    const { chapters, retry, atEnd, reset, loading } = useChapterChain('s', ch(1), 50, false)
    useEffect(() => { latest = { chapters, retry, atEnd, reset, loading } })
    return <div data-reader-body ref={(el) => { rootEl = el }}>{chapters.map((c) => <section key={c.n} data-n={c.n} />)}</div>
  }
  render(<WebProbe />)
  fakeLayout(rootEl!)
  rootEl!.scrollTop = 1800
  act(() => { latest!.reset() })
  expect(rootEl!.scrollTop).toBe(0)
})
