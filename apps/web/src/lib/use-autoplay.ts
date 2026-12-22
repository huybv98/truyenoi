'use client'

import { useCallback, useEffect, useRef } from 'react'

type Opts = { intervalMs: number; pauseMs?: number; enabled?: boolean }

// Calls `tick` every intervalMs. pause(ms) restarts the countdown after ms (Infinity = until resume()).
// Ticks are skipped (not queued) while the tab is hidden or the user prefers reduced motion.
export function useAutoplay(tick: () => void, { intervalMs, pauseMs = 0, enabled = true }: Opts) {
  const tickRef = useRef(tick)
  const scheduleRef = useRef<(delay: number) => void>(() => {})
  useEffect(() => { tickRef.current = tick })

  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = (delay: number) => {
      clearTimeout(timer)
      if (!Number.isFinite(delay)) return
      timer = setTimeout(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!document.hidden && !reduced) tickRef.current()
        schedule(intervalMs)
      }, delay)
    }
    scheduleRef.current = schedule
    schedule(intervalMs)
    return () => {
      clearTimeout(timer)
      scheduleRef.current = () => {}
    }
  }, [enabled, intervalMs])

  const pause = useCallback((ms: number = pauseMs) => scheduleRef.current(ms), [pauseMs])
  const resume = useCallback(() => scheduleRef.current(intervalMs), [intervalMs])
  return { pause, resume }
}
