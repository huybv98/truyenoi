import { useCallback, useEffect, useRef } from 'react'
import { z } from 'zod'
import { apiFetch } from '@/lib/api/client'
import { safeSet } from '@/lib/storage'
import { useFlushOnLeave } from '@/lib/use-flush-on-leave'

const GAP_MS = 2000

// Logged in: PUT progress at most once per 2 s (trailing call, flushed on leave). Guest: keep it on the device.
export function useReadProgress(slug: string, n: number, isLoggedIn: boolean) {
  const lastSent = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<number | null>(null)
  const slugRef = useRef(slug)
  useEffect(() => { slugRef.current = slug }, [slug])

  const send = useCallback((keepalive: boolean) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const n = pending.current
    if (n === null) return
    pending.current = null
    lastSent.current = Date.now()
    apiFetch(`/api/v1/me/progress/${slugRef.current}`, z.undefined(), { method: 'PUT', keepalive, body: JSON.stringify({ mode: 'read', n }) }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      // Logged out mid-session: a queued PUT belongs to the old account, so drop it instead of flushing.
      pending.current = null
      if (timer.current) { clearTimeout(timer.current); timer.current = null }
      safeSet(`truyen-progress-${slug}`, String(n)); return
    }
    pending.current = n
    if (timer.current) return
    const wait = lastSent.current + GAP_MS - Date.now()
    if (wait <= 0) send(false); else timer.current = setTimeout(() => send(false), wait)
  }, [slug, n, isLoggedIn, send])

  useFlushOnLeave(send)
  useEffect(() => () => send(true), [send])
}
