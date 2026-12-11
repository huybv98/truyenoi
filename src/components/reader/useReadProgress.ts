import { useCallback, useEffect, useRef } from 'react'
import { z } from 'zod'
import { apiFetch } from '@/lib/api/client'
import { safeSet } from '@/lib/storage'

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
    if (!isLoggedIn) { safeSet(`truyen-progress-${slug}`, String(n)); return }
    pending.current = n
    if (timer.current) return
    const wait = lastSent.current + GAP_MS - Date.now()
    if (wait <= 0) send(false); else timer.current = setTimeout(() => send(false), wait)
  }, [slug, n, isLoggedIn, send])

  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') send(true) }
    const leave = () => send(true)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
      send(true)
    }
  }, [send])
}
