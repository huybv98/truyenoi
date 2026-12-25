// What fingers on a comic page mean, for the page modes of the web and the app.
// 'worklet': the app runs these on its UI thread. Such a function takes along what it uses when it is made, so that stands above it.

const SWIPE_PX = 50
const TAP_SLOP_PX = 10
// A second tap within this window (and this close) is a double tap; a single tap waits this long before it counts.
export const ZOOM_TAP_MS = 250
export const ZOOM_TAP_PX = 40
const MAX_ZOOM = 4

// The page is drawn with transform: translate(x, y) scale(s), origin at the top left.
export interface Zoom { s: number; x: number; y: number }
export const NO_ZOOM: Zoom = { s: 1, x: 0, y: 0 }

export interface Pt { x: number; y: number }

export function dist(a: Pt, b: Pt): number {
  'worklet'
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function mid(a: Pt, b: Pt): Pt {
  'worklet'
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

// Keeps the scaled content covering the stage, so it cannot be dragged off screen.
export function clampPan(z: Zoom, w: number, h: number): Zoom {
  'worklet'
  return { s: z.s, x: Math.min(0, Math.max(w * (1 - z.s), z.x)), y: Math.min(0, Math.max(h * (1 - z.s), z.y)) }
}

// Scales to `scale` (1..MAX_ZOOM) keeping the content point under (px, py) where it is on screen.
export function zoomAt(z: Zoom, scale: number, px: number, py: number, w: number, h: number): Zoom {
  'worklet'
  const s = Math.min(MAX_ZOOM, Math.max(1, scale))
  const k = s / z.s
  return clampPan({ s, x: px - (px - z.x) * k, y: py - (py - z.y) * k }, w, h)
}

// Two fingers, now at a and b. `from`: their distance and the scale when both were down, and where their midpoint was last.
// Scales about the midpoint, and follows it as it moves.
export function pinchTo(z: Zoom, from: { d: number; s: number; m: Pt }, a: Pt, b: Pt, w: number, h: number): Zoom {
  'worklet'
  const m = mid(a, b)
  const n = zoomAt(z, (from.s * dist(a, b)) / (from.d || 1), m.x, m.y, w, h)
  return clampPan({ s: n.s, x: n.x + m.x - from.m.x, y: n.y + m.y - from.m.y }, w, h)
}

// A double tap: 2x at the point, or back to 1x.
export function zoomByTap(z: Zoom, p: Pt, w: number, h: number): Zoom {
  'worklet'
  return z.s > 1 ? NO_ZOOM : zoomAt(z, 2, p.x, p.y, w, h)
}

// What one finger did between down and up, at zoom `s`. While zoomed a drag pans and never turns the page.
export function lift(start: Pt, end: Pt, s: number): 'tap' | 'swipe' | null {
  'worklet'
  const dx = end.x - start.x, dy = end.y - start.y
  if (Math.hypot(dx, dy) < TAP_SLOP_PX) return 'tap'
  return s === 1 && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) ? 'swipe' : null
}

// Thirds of the width (`f` is 0..1): the outer ones turn pages, the middle one (0) shows or hides the bars.
export function tapStep(f: number, rtl: boolean): 1 | -1 | 0 {
  'worklet'
  if (f < 1 / 3) return rtl ? 1 : -1
  return f > 2 / 3 ? (rtl ? -1 : 1) : 0
}

// A finger moving left pulls in the page on the right: the next one left-to-right, the previous one right-to-left.
export function swipeStep(dx: number, rtl: boolean): 1 | -1 {
  'worklet'
  return (dx < 0) !== rtl ? 1 : -1
}
