import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { NO_ZOOM, ZOOM_TAP_MS, ZOOM_TAP_PX, clampPan, dist, lift, mid, pinchTo, zoomAt, zoomByTap, type Pt, type Zoom } from '@truyenoi/api/page-gestures'

// Taps report where they landed (0..1 across the stage) and swipes their horizontal distance; the pager decides what they mean.
// Pointer Events cover touch, pen and mouse, so a mouse drag on the web turns pages like a swipe.
// Zoom: pinch, double tap (2x at the point / back to 1x), Ctrl + wheel; a drag pans while zoomed and never turns the page.
// The stage remounts per page, which is what resets the zoom.
export function usePageGestures(on: { tap(fraction: number): void; swipe(dx: number): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<Zoom>(NO_ZOOM)
  // Pointers currently down, in stage coordinates.
  const pts = useRef(new Map<number, Pt>())
  // One gesture lasts from the first pointer down to the last pointer up.
  const g = useRef<{ start: Pt; multi: boolean; pinch: { d: number; s: number; m: Pt } | null } | null>(null)
  const lastTap = useRef<{ t: number; p: Pt } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Native and non-passive: React's wheel listener is passive, and the browser would zoom the whole page instead.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      setZoom((z) => zoomAt(z, z.s * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top, r.width, r.height))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const local = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { p: { x: e.clientX - r.left, y: e.clientY - r.top }, w: r.width, h: r.height }
  }

  return {
    ref,
    zoom,
    onPointerDown(e: PointerEvent<HTMLElement>) {
      // The screen-reader page buttons handle their own clicks.
      if ((e.target as Element).closest('a,button')) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      const { p } = local(e)
      pts.current.set(e.pointerId, p)
      if (!g.current) g.current = { start: p, multi: false, pinch: null }
      const [a, b] = [...pts.current.values()]
      if (b) g.current = { ...g.current, multi: true, pinch: { d: dist(a, b), s: zoom.s, m: mid(a, b) } }
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const prev = pts.current.get(e.pointerId)
      const cur = g.current
      if (!prev || !cur) return
      const { p, w, h } = local(e)
      pts.current.set(e.pointerId, p)
      const [a, b] = [...pts.current.values()]
      if (b && cur.pinch) {
        const from = cur.pinch
        cur.pinch = { ...from, m: mid(a, b) }
        setZoom((z) => pinchTo(z, from, a, b, w, h))
      } else if (!b && zoom.s > 1) {
        setZoom((z) => clampPan({ ...z, x: z.x + p.x - prev.x, y: z.y + p.y - prev.y }, w, h))
      }
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      if (!pts.current.delete(e.pointerId)) return
      const cur = g.current
      if (!cur || pts.current.size > 0) {
        // One finger lifted off a pinch: the other one now pans from where it is.
        if (cur) cur.pinch = null
        return
      }
      g.current = null
      if (cur.multi) return
      const { p, w, h } = local(e)
      const did = lift(cur.start, p, zoom.s)
      if (did === 'swipe') on.swipe(p.x - cur.start.x)
      if (did !== 'tap') return
      const now = Date.now()
      const lt = lastTap.current
      if (lt && now - lt.t < ZOOM_TAP_MS && dist(lt.p, p) < ZOOM_TAP_PX) {
        clearTimeout(timer.current)
        lastTap.current = null
        setZoom((z) => zoomByTap(z, p, w, h))
        return
      }
      lastTap.current = { t: now, p }
      const f = p.x / w
      timer.current = setTimeout(() => on.tap(f), ZOOM_TAP_MS)
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      pts.current.delete(e.pointerId)
      if (pts.current.size === 0) g.current = null
    },
  }
}
