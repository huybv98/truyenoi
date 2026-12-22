import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Place } from './useReadProgress'

const scroller = () => document.querySelector<HTMLElement>('[data-reader-body]')
const section = (root: HTMLElement, n: number) => root.querySelector<HTMLElement>(`section[data-n="${n}"]`)

// Share of chapter n scrolled past the top of the reader, 0–1 with two decimals.
export function placeOf(root: HTMLElement, n: number): number | null {
  const s = section(root, n)
  if (!s) return null
  const r = s.getBoundingClientRect()
  const share = (root.getBoundingClientRect().top - r.top) / Math.max(1, r.height)
  return Math.round(Math.min(1, Math.max(0, share)) * 100) / 100
}

// Scroll modes: opens chapter `first` at `resume` (once, before paint), then reports the place inside chapter n as it changes.
export function useScrollPlace(first: number, n: number, enabled: boolean, resume: number | null, setPlace: (p: Place) => void) {
  const resumed = useRef(false)
  useLayoutEffect(() => {
    // Only the first layout: a later switch from page to scroll mode keeps the reader where it is.
    if (resumed.current) return
    resumed.current = true
    if (!enabled) return
    const root = scroller()
    const s = root && resume !== null ? section(root, first) : null
    if (root && s) root.scrollTop += s.getBoundingClientRect().top - root.getBoundingClientRect().top + resume! * s.getBoundingClientRect().height
  }, [enabled, first, resume])

  useEffect(() => {
    const root = scroller()
    if (!enabled || !root) return
    let last: number | null = null
    const measure = () => {
      const v = placeOf(root, n)
      if (v !== null && v !== last) { last = v; setPlace({ offset: v }) }
    }
    measure()
    root.addEventListener('scroll', measure, { passive: true })
    return () => root.removeEventListener('scroll', measure)
  }, [enabled, n, setPlace])
}
