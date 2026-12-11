import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api/client'
import { chapterSchema } from '@/lib/api/schemas'
import type { Chapter } from '@/lib/api/types'

// `enabled` is false until the layout is known (app) so desktop hydration never loads; observers re-attach when it flips.
// Appends the next chapter when the sentinel is within 600px of the bottom of the [data-reader-body] scroller.
export function useChapterChain(slug: string, first: Chapter, total: number, enabled: boolean) {
  const [chapters, setChapters] = useState<Chapter[]>([first])
  const [currentN, setCurrentN] = useState(first.n)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const pending = useRef(new Set<number>())
  const last = chapters[chapters.length - 1]
  const atEnd = last.nextN === null || last.n >= total

  const loadNext = useCallback(async () => {
    const n = last.nextN
    if (n === null || pending.current.has(n)) return
    pending.current.add(n)
    setError(false); setLoading(true)
    try {
      const ch = await apiFetch(`/api/v1/stories/${slug}/chapters/${n}`, chapterSchema)
      setChapters((cs) => (cs.some((c) => c.n === ch.n) ? cs : [...cs, ch]))
    } catch { setError(true) } finally { pending.current.delete(n); setLoading(false) }
  }, [slug, last])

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
  }, [enabled, chapters.length])

  return { chapters, currentN, atEnd, sentinelRef, loading, error, retry: loadNext }
}
