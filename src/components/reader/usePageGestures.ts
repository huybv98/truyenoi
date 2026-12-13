import { useRef, type PointerEvent } from 'react'

const SWIPE_PX = 50
const TAP_SLOP_PX = 10

// Taps report where they landed (0..1 across the stage) and swipes their horizontal distance; the pager decides what they mean.
// Pointer Events cover touch, pen and mouse, so a mouse drag on the web turns pages like a swipe.
export function usePageGestures(on: { tap(fraction: number): void; swipe(dx: number): void }) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      // The screen-reader page buttons handle their own clicks.
      if (!e.isPrimary || (e.target as Element).closest('a,button')) return
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const s = start.current
      if (!s || s.id !== e.pointerId) return
      start.current = null
      const dx = e.clientX - s.x, dy = e.clientY - s.y
      if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) on.swipe(dx)
      else if (Math.hypot(dx, dy) < TAP_SLOP_PX) {
        const r = e.currentTarget.getBoundingClientRect()
        on.tap((e.clientX - r.left) / r.width)
      }
    },
    onPointerCancel() { start.current = null },
  }
}
