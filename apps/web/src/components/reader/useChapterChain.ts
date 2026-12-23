import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { chapterSchema } from '@truyenoi/api/schemas'
import type { Chapter } from '@truyenoi/api/types'

// Older chapters beyond this are unmounted so a long session does not grow the DOM without bound.
export const MAX_MOUNTED = 5

// `enabled` is false until the layout is known (app) so desktop hydration never loads; observers re-attach when it flips.
// Appends the next chapter when the sentinel is within 600px of the bottom of the [data-reader-body] scroller.
export function useChapterChain(slug: string, first: Chapter, total: number, enabled: boolean) {
  const [chapters, setChapters] = useState<Chapter[]>([first])
  const [currentN, setCurrentN] = useState(first.n)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const pending = useRef(new Set<number>())
  // Aborts in-flight loads on unmount (a TOC jump remounts the reader through its key).
  const ctrl = useRef<AbortController | null>(null)
  useEffect(() => {
    ctrl.current = new AbortController()
    return () => ctrl.current?.abort()
  }, [])
  // Position of the first kept section before older chapters are removed, to restore it afterwards.
  const anchor = useRef<{ n: number; top: number } | null>(null)
  // A TOC jump to the chapter the page opened on keeps the same route key, so the reader is not remounted:
  // drop everything loaded, cancel in-flight loads and go back to the top.
  const reset = useCallback(() => {
    ctrl.current?.abort(); ctrl.current = new AbortController()
    pending.current.clear(); anchor.current = null
    setChapters([first]); setCurrentN(first.n); setError(false); setLoading(false)
    // Web and paged comics render no sentinel; the page has a single reader scroller, so look it up directly.
    const root = sentinelRef.current?.closest('[data-reader-body]') ?? document.querySelector('[data-reader-body]')
    if (root) root.scrollTop = 0
  }, [first])
  const last = chapters[chapters.length - 1]
  const atEnd = last.nextN === null || last.n >= total

  const loadNext = useCallback(async () => {
    const n = last.nextN
    if (n === null || pending.current.has(n)) return
    pending.current.add(n)
    setError(false); setLoading(true)
    const signal = ctrl.current?.signal
    try {
      const ch = await apiFetch(`/api/v1/stories/${slug}/chapters/${n}`, chapterSchema, { signal })
      if (signal?.aborted) return
      if (chapters.some((c) => c.n === ch.n)) return
      const drop = chapters.length + 1 - MAX_MOUNTED
      const root = sentinelRef.current?.closest('[data-reader-body]')
      const keep = drop > 0 ? root?.querySelector(`section[data-n="${chapters[drop].n}"]`) : null
      if (keep) anchor.current = { n: chapters[drop].n, top: keep.getBoundingClientRect().top }
      setChapters((cs) => [...cs, ch].slice(-MAX_MOUNTED))
    } catch { if (!signal?.aborted) setError(true) } finally {
      // An aborted call is stale (unmount or reset); a newer load of the same n may own pending/loading now.
      if (!signal?.aborted) { pending.current.delete(n); setLoading(false) }
    }
  }, [slug, chapters, last])

  // Dropping chapters above the viewport shifts everything up; scroll by the same amount so nothing jumps.
  useLayoutEffect(() => {
    const a = anchor.current
    if (!a) return
    anchor.current = null
    const root = sentinelRef.current?.closest('[data-reader-body]')
    const el = root?.querySelector(`section[data-n="${a.n}"]`)
    if (root && el) root.scrollTop += el.getBoundingClientRect().top - a.top
  }, [chapters])

  // A fresh observer per appended chapter re-fires when the sentinel is still near the bottom.
  useEffect(() => {
    const el = sentinelRef.current
    const root = el?.closest('[data-reader-body]')
    if (!enabled || !el || !root || atEnd || error) return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) void loadNext() }, { root, rootMargin: '0px 0px 600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [enabled, atEnd, error, loadNext])

  // The chapter whose section crosses a thin band near the top of the scroller is the current one.
  useEffect(() => {
    const root = sentinelRef.current?.closest('[data-reader-body]')
    if (!enabled || !root) return
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setCurrentN(Number((e.target as HTMLElement).dataset.n))
    }, { root, rootMargin: '-20% 0px -75% 0px' })
    root.querySelectorAll('section[data-n]').forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [enabled, chapters])

  return { chapters, currentN, atEnd, sentinelRef, loading, error, retry: loadNext, reset }
}
