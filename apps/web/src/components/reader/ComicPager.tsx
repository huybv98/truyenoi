'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Slider } from '@/components/ui/slider'
import { apiFetch } from '@truyenoi/api/client'
import { chapterSchema } from '@truyenoi/api/schemas'
import type { Chapter } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'
import { CHAIN_TEXT } from '@truyenoi/api/reader'
import type { ComicSettings } from '@truyenoi/api/types'
import { ReaderShell, type ToolItem } from './ReaderShell'
import { prefetchOnce } from './useNextPrefetch'
import { usePageGestures } from './usePageGestures'

type ComicChapter = Extract<Chapter, { kind: 'comic' }>
type Step = -1 | 1

// Arrows follow the reading direction; PageUp/PageDown and Space do not.
export function pageStep(key: string, shift: boolean, rtl: boolean): Step | 0 {
  if (key === 'PageDown' || (key === ' ' && !shift)) return 1
  if (key === 'PageUp' || key === ' ') return -1
  if (key === 'ArrowRight') return rtl ? -1 : 1
  if (key === 'ArrowLeft') return rtl ? 1 : -1
  return 0
}

// Set right before going back a chapter so that chapter opens on its last page. Not in the URL: the App Router
// updates the address after rendering the new page, so the pager could not read it when picking its first page.
let openOnLast: string | null = null

const NO_KEYS = 'input,textarea,select,[contenteditable],[role=slider],[role=dialog]'
const srBtn = 'sr-only focus:not-sr-only focus:absolute focus:top-1/2 focus:z-10 focus:min-h-11 focus:-translate-y-1/2 focus:rounded-full focus:bg-sf focus:px-4 focus:text-fg focus:outline-2 focus:outline-ac'

export function ComicPager({ slug, chapter, total, settings, shell, startPage = null, onPage }: {
  slug: string; chapter: ComicChapter; total: number; settings: ComicSettings; startPage?: number | null; onPage?: (page: number) => void
  shell: { backHref: string; tools: ToolItem[]; panels: ReactNode; bg: string; fg: string }
}) {
  const router = useRouter()
  const { n, pages, prevN, nextN } = chapter
  const count = pages.length
  const marker = `${slug}/${n}`
  const [i, setI] = useState(() => (openOnLast === marker ? Math.max(0, count - 1) : startPage ? Math.min(startPage, count) - 1 : 0))
  useEffect(() => { if (openOnLast === marker) openOnLast = null }, [marker])
  // Direction of the last move, for the slide-in; 0 until the reader moves so the first page does not slide.
  const [step, setStep] = useState<Step | 0>(0)
  const [end, setEnd] = useState(false)
  const rtl = settings.direction === 'rtl'
  useEffect(() => { onPage?.(i + 1) }, [i, onPage])

  const jump = useCallback((to: number, d: Step) => { setI(to); setStep(d); setEnd(false) }, [])
  const go = useCallback((d: Step) => {
    const to = i + d
    if (to >= count) {
      if (nextN === null) setEnd(true)
      else router.push(`/truyen/${slug}/chuong/${nextN}`)
    } else if (to < 0) {
      if (prevN === null) return
      openOnLast = `${slug}/${prevN}`
      router.push(`/truyen/${slug}/chuong/${prevN}`)
    } else jump(to, d)
  }, [i, count, nextN, prevN, router, slug, jump])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Radix's slider marks its own arrow keys handled; typing and dialogs keep their keys.
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest(NO_KEYS) || (e.key === ' ' && t?.closest('a,button'))) return
      const d = pageStep(e.key, e.shiftKey, rtl)
      if (d) { e.preventDefault(); go(d) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, rtl])

  // Same rule as scroll mode: from the second-to-last page, fetch the next chapter and prefetch its first 3 images.
  const [prefetch, setPrefetch] = useState<string[]>([])
  const [done] = useState(() => new Set<number>())
  const near = i >= count - 2
  useEffect(() => {
    if (!near) return
    void prefetchOnce(done, n, nextN, settings.quality, () => apiFetch(`/api/v1/stories/${slug}/chapters/${nextN}`, chapterSchema))
      .then((urls) => { if (urls) setPrefetch(urls) })
  }, [near, done, n, nextN, settings.quality, slug])

  const page = pages[i]
  const fromRight = step !== 0 && (step === 1) !== rtl
  const footer = count > 1 && (
    <Slider min={1} max={count} step={1} value={[i + 1]} dir={rtl ? 'rtl' : 'ltr'} aria-label="Chọn trang" onValueChange={(v) => jump(v[0] - 1, v[0] - 1 > i ? 1 : -1)} />
  )
  return (
    <ReaderShell
      title={`Chương ${n}: ${chapter.title}`} progressText={`Trang ${i + 1} / ${count} · Chương ${n}/${total}`} footer={footer} {...shell}
    >
      {(toggleBars) => (
        <div className="relative h-full overflow-hidden">
          {prefetch.map((href) => <link key={href} rel="prefetch" as="image" href={href} />)}
          <Stage key={i} rtl={rtl} go={go} onMenu={toggleBars}>
            {page && (
              // eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule
              <img
                src={page.url} width={page.width} height={page.height} decoding="async" draggable={false} alt={`Chương ${n}, trang ${i + 1}`}
                className={cn('h-full w-full object-contain', step !== 0 && 'motion-safe:animate-in motion-safe:fade-in-0', step !== 0 && (fromRight ? 'motion-safe:slide-in-from-right-8' : 'motion-safe:slide-in-from-left-8'))}
              />
            )}
          </Stage>
          {/* Warm the cache for the next two pages; hidden images still load, unlike lazy ones. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
          {pages.slice(i + 1, i + 3).map((p, k) => <img key={`${i + 1 + k}-${p.url}`} src={p.url} alt="" hidden />)}
          <p className="sr-only" aria-live="polite">Trang {i + 1} / {count}</p>
          <button type="button" onClick={() => go(-1)} className={cn(srBtn, rtl ? 'focus:right-2' : 'focus:left-2')}>Trang trước</button>
          <button type="button" onClick={() => go(1)} className={cn(srBtn, rtl ? 'focus:left-2' : 'focus:right-2')}>Trang sau</button>
          {end && (
            <p role="status" className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1.5 text-xs whitespace-nowrap text-white">{CHAIN_TEXT.end}</p>
          )}
        </div>
      )}
    </ReaderShell>
  )
}

// Keyed by page index, so whatever a page did to the stage (zoom, a pending tap) ends when the page changes.
function Stage({ rtl, go, onMenu, children }: { rtl: boolean; go: (d: Step) => void; onMenu: () => void; children: ReactNode }) {
  const { ref, zoom, ...handlers } = usePageGestures({
    // Thirds: the outer ones turn pages, the middle one toggles the bars.
    tap: (f) => { if (f < 1 / 3) go(rtl ? 1 : -1); else if (f > 2 / 3) go(rtl ? -1 : 1); else onMenu() },
    // A finger moving left pulls in the page on the right: the next one left-to-right, the previous one right-to-left.
    swipe: (dx) => go((dx < 0) !== rtl ? 1 : -1),
  })
  // touch-action: none only here, so scroll mode keeps the browser's own pinch zoom.
  return (
    <div ref={ref} data-testid="comic-pager" className="h-full touch-none select-none" {...handlers}>
      <div
        data-testid="comic-zoom" className="h-full w-full origin-top-left"
        style={zoom.s > 1 ? { transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` } : undefined}
      >
        {children}
      </div>
    </div>
  )
}
