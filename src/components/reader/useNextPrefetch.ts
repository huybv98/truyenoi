import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api/client'
import { chapterSchema } from '@/lib/api/schemas'
import type { Chapter } from '@/lib/api/types'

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
    return next.kind === 'comic' ? next.pages.slice(0, 3).map((p) => p.url) : []
  } catch { done.delete(n); return null }
}

// Returns image URLs (first 3 pages of the next chapter) once the last ~2 pages of the last loaded chapter near the viewport.
export function useNextPrefetch(slug: string, chapters: Chapter[], quality: 'auto' | 'save'): string[] {
  const [urls, setUrls] = useState<string[]>([])
  const done = useRef(new Set<number>())
  const chaptersRef = useRef(chapters)
  useEffect(() => { chaptersRef.current = chapters })
  const last = chapters[chapters.length - 1]

  useEffect(() => {
    const rootEl = document.querySelector('[data-reader-body]')
    const imgs = rootEl?.querySelectorAll(`section[data-n="${last.n}"] [data-testid=comic-page]`)
    if (!rootEl || !imgs || !imgs.length || quality === 'save' || last.nextN === null) return
    const nextN = last.nextN
    const io = new IntersectionObserver(async (es) => {
      if (!es.some((e) => e.isIntersecting)) return
      const load = async () => chaptersRef.current.find((c) => c.n === nextN) ?? await apiFetch(`/api/v1/stories/${slug}/chapters/${nextN}`, chapterSchema)
      const found = await prefetchOnce(done.current, last.n, nextN, quality, load)
      if (found) { setUrls((u) => mergeUrls(u, found)); io.disconnect() }
    }, { root: rootEl, rootMargin: '0px 0px 800px 0px' })
    Array.from(imgs).slice(-2).forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [slug, last, quality])

  return urls
}
