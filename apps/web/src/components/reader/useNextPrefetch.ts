import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { COMIC_AHEAD } from '@truyenoi/api/reader'
import { chapterSchema } from '@truyenoi/api/schemas'
import type { Chapter } from '@truyenoi/api/types'

// Once per chapter, never on data-saver.
export function shouldPrefetch(done: Set<number>, n: number, nextN: number | null, quality: 'auto' | 'save'): boolean {
  return quality !== 'save' && nextN !== null && !done.has(n)
}

// Mock pages repeat across chapters; duplicates would also collide as React keys.
export const mergeUrls = (a: string[], b: string[]): string[] => [...new Set([...a, ...b])]

// Resolves to the URLs on success; null when skipped or failed (a failure frees the chapter so the next intersection retries).
export async function prefetchOnce(done: Set<number>, n: number, nextN: number | null, quality: 'auto' | 'save', load: () => Promise<Chapter>): Promise<string[] | null> {
  if (!shouldPrefetch(done, n, nextN, quality)) return null
  done.add(n)
  try {
    const next = await load()
    return next.kind === 'comic' ? next.pages.slice(0, COMIC_AHEAD.nextPages).map((p) => p.url) : []
  } catch { done.delete(n); return null }
}

// Returns image URLs (first 3 pages of the next chapter) once the last ~2 pages of the last loaded chapter near the viewport.
// Attach `ref` to an element inside the [data-reader-body] scroller that wraps the chapter sections.
export function useNextPrefetch(slug: string, chapters: Chapter[], quality: 'auto' | 'save') {
  // Keyed by slug so a different story neither shows nor suppresses the previous story's prefetch.
  const [state, setState] = useState<{ slug: string; urls: string[]; done: Set<number> }>({ slug, urls: [], done: new Set() })
  if (state.slug !== slug) setState({ slug, urls: [], done: new Set() })
  const done = state.slug === slug ? state.done : null
  const ref = useRef<HTMLDivElement>(null)
  const chaptersRef = useRef(chapters)
  useEffect(() => { chaptersRef.current = chapters }, [chapters])
  const last = chapters[chapters.length - 1]

  useEffect(() => {
    if (!done) return
    const rootEl = ref.current?.closest('[data-reader-body]')
    const imgs = ref.current?.querySelectorAll(`section[data-n="${last.n}"] [data-testid=comic-page]`)
    if (!rootEl || !imgs || !imgs.length || quality === 'save' || last.nextN === null) return
    const nextN = last.nextN
    const io = new IntersectionObserver(async (es) => {
      if (!es.some((e) => e.isIntersecting)) return
      const load = async () => chaptersRef.current.find((c) => c.n === nextN) ?? await apiFetch(`/api/v1/stories/${slug}/chapters/${nextN}`, chapterSchema)
      const found = await prefetchOnce(done, last.n, nextN, quality, load)
      if (found) { setState((s) => (s.slug === slug ? { ...s, urls: mergeUrls(s.urls, found) } : s)); io.disconnect() }
    }, { root: rootEl, rootMargin: `0px 0px ${COMIC_AHEAD.within}px 0px` })
    Array.from(imgs).slice(-COMIC_AHEAD.lastPages).forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [slug, last, quality, done])

  return { urls: state.slug === slug ? state.urls : [], ref }
}
