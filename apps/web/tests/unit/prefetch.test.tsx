import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mergeUrls, useNextPrefetch } from '@/components/reader/useNextPrefetch'
import type { Chapter } from '@truyenoi/api/types'

const pages = (n: number) => [1, 2, 3, 4].map((i) => ({ url: `/c${n}p${i}.svg`, width: 360, height: 480 }))
const ch = (n: number): Chapter => ({ kind: 'comic', story: { slug: 's', title: 'T', type: 'comic', chapterCount: 5 }, n, title: 't', prevN: null, nextN: n + 1, commentCount: 0, pages: pages(n) })

describe('mergeUrls', () => {
  it('drops duplicates, keeps order', () => {
    expect(mergeUrls(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c'])
  })
})

describe('useNextPrefetch', () => {
  const observers: { cb: IntersectionObserverCallback; live: boolean }[] = []
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    observers.length = 0
    vi.stubGlobal('IntersectionObserver', class {
      o = { cb: null as unknown as IntersectionObserverCallback, live: true }
      constructor(cb: IntersectionObserverCallback) { this.o.cb = cb; observers.push(this.o) }
      observe() {}
      disconnect() { this.o.live = false }
    })
    fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(async () => new Response(JSON.stringify(ch(2)), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  // Stable identity: a fresh array per render would recreate the observer and mask the disconnect.
  const chapters = [ch(1)]
  function Probe({ slug = 's' }: { slug?: string }) {
    const { urls, ref } = useNextPrefetch(slug, chapters, 'auto')
    return <div data-reader-body><div ref={ref}><section data-n={1}><div data-testid="comic-page" /></section></div><output>{urls.join(',')}</output></div>
  }
  const hit = () => act(async () => { observers[0].cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver) })

  it('retries after a failed fetch, disconnects only on success', async () => {
    const { container } = render(<Probe />)
    await hit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(observers[0].live).toBe(true)
    await hit()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(observers[0].live).toBe(false)
    expect(observers).toHaveLength(1)
    expect(container.querySelector('output')?.textContent).toBe('/c2p1.svg,/c2p2.svg,/c2p3.svg')
  })

  it('đổi slug thì bỏ URL cũ và cho phép tải trước lại', async () => {
    const { container, rerender } = render(<Probe />)
    await hit(); await hit()
    expect(container.querySelector('output')?.textContent).toContain('/c2p1.svg')
    rerender(<Probe slug="t" />)
    expect(container.querySelector('output')?.textContent).toBe('')
    const calls = fetchMock.mock.calls.length
    await act(async () => { observers[observers.length - 1].cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver) })
    expect(fetchMock.mock.calls.length).toBe(calls + 1)
    expect(fetchMock.mock.calls[calls][0]).toContain('/stories/t/')
  })
})
