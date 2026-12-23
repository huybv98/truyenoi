import { useCallback, useEffect, useRef } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { safeSet } from '@/lib/storage'
import { useFlushOnLeave } from '@/lib/use-flush-on-leave'

const GAP_MS = 2000

// Where in the chapter the reader is: a 0–1 share of its height (scrolling), or the page (comic page mode).
export interface Place { offset?: number; page?: number }

// Logged in: PUT progress at most once per 2 s (trailing call, flushed on leave). Guest: keep it on the device.
// Returns setPlace: the place inside chapter n, sent with it; a new n starts with no place.
export function useReadProgress(slug: string, n: number, isLoggedIn: boolean): (p: Place) => void {
  const lastSent = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<{ n: number; place: Place } | null>(null)
  const cur = useRef({ slug, n, isLoggedIn, place: {} as Place })

  const send = useCallback((keepalive: boolean) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const p = pending.current
    if (p === null) return
    pending.current = null
    lastSent.current = Date.now()
    apiFetch(`/api/v1/me/progress/${cur.current.slug}`, z.undefined(), { method: 'PUT', keepalive, body: JSON.stringify({ mode: 'read', n: p.n, ...p.place }) }).catch(() => {})
  }, [])

  const queue = useCallback(() => {
    const { slug, n, isLoggedIn, place } = cur.current
    if (!isLoggedIn) {
      // Logged out mid-session: a queued PUT belongs to the old account, so drop it instead of flushing.
      pending.current = null
      if (timer.current) { clearTimeout(timer.current); timer.current = null }
      safeSet(`truyen-progress-${slug}`, String(n))
      safeSet(`truyen-progress-pos-${slug}`, JSON.stringify({ n, ...place }))
      return
    }
    pending.current = { n, place }
    if (timer.current) return
    const wait = lastSent.current + GAP_MS - Date.now()
    if (wait <= 0) send(false); else timer.current = setTimeout(() => send(false), wait)
  }, [send])

  useEffect(() => {
    // Keep the place unless the chapter changed: child effects (ComicPager's first page) run before this one and set it.
    const same = cur.current.slug === slug && cur.current.n === n
    cur.current = { slug, n, isLoggedIn, place: same ? cur.current.place : {} }
    queue()
  }, [slug, n, isLoggedIn, queue])

  useFlushOnLeave(send)
  useEffect(() => () => send(true), [send])

  return useCallback((place: Place) => { cur.current = { ...cur.current, place }; queue() }, [queue])
}
