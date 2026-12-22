import { useEffect, useRef, useState, type PointerEvent } from 'react'

const SWIPE_PX = 50
const TAP_SLOP_PX = 10
// A second tap within this window (and this close) is a double tap; a single tap waits this long before it counts.
const DOUBLE_TAP_MS = 250
const DOUBLE_TAP_PX = 40
export const MAX_ZOOM = 4

// The stage content is drawn with transform: translate(x, y) scale(s), origin at the top left.
export interface Zoom { s: number; x: number; y: number }
const NO_ZOOM: Zoom = { s: 1, x: 0, y: 0 }

// Keeps the scaled content covering the stage, so it cannot be dragged off screen.
export function clampPan(z: Zoom, w: number, h: number): Zoom {
  return { s: z.s, x: Math.min(0, Math.max(w * (1 - z.s), z.x)), y: Math.min(0, Math.max(h * (1 - z.s), z.y)) }
}

// Scales to `scale` (1..MAX_ZOOM) keeping the content point under (px, py) where it is on screen.
export function zoomAt(z: Zoom, scale: number, px: number, py: number, w: number, h: number): Zoom {
  const s = Math.min(MAX_ZOOM, Math.max(1, scale))
  const k = s / z.s
  return clampPan({ s, x: px - (px - z.x) * k, y: py - (py - z.y) * k }, w, h)
}

type Pt = { x: number; y: number }
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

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
        const { d, s, m } = cur.pinch
        const nm = mid(a, b)
        cur.pinch = { d, s, m: nm }
        // Scale about the fingers' midpoint, and follow the midpoint as it moves.
        setZoom((z) => {
          const n = zoomAt(z, (s * dist(a, b)) / d, nm.x, nm.y, w, h)
          return clampPan({ s: n.s, x: n.x + nm.x - m.x, y: n.y + nm.y - m.y }, w, h)
        })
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
      const dx = p.x - cur.start.x, dy = p.y - cur.start.y
      if (Math.hypot(dx, dy) >= TAP_SLOP_PX) {
        if (zoom.s === 1 && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) on.swipe(dx)
        return
      }
      const now = Date.now()
      const lt = lastTap.current
      if (lt && now - lt.t < DOUBLE_TAP_MS && dist(lt.p, p) < DOUBLE_TAP_PX) {
        clearTimeout(timer.current)
        lastTap.current = null
        setZoom((z) => (z.s > 1 ? NO_ZOOM : zoomAt(z, 2, p.x, p.y, w, h)))
        return
      }
      lastTap.current = { t: now, p }
      const f = p.x / w
      timer.current = setTimeout(() => on.tap(f), DOUBLE_TAP_MS)
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      pts.current.delete(e.pointerId)
      if (pts.current.size === 0) g.current = null
    },
  }
}
