import { useEffect, useRef } from 'react'
import { z } from 'zod'
import { apiFetch } from '@/lib/api/client'
import { safeSet } from '@/lib/storage'

const GAP_MS = 2000

// Logged in: PUT progress at most once per 2 s (with a trailing call). Guest: keep it on the device.
export function useReadProgress(slug: string, n: number, isLoggedIn: boolean) {
  const lastSent = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef(n)
  useEffect(() => {
    latest.current = n
    if (!isLoggedIn) { safeSet(`truyen-progress-${slug}`, String(n)); return }
    const send = () => {
      timer.current = null
      lastSent.current = Date.now()
      apiFetch(`/api/v1/me/progress/${slug}`, z.undefined(), { method: 'PUT', body: JSON.stringify({ mode: 'read', n: latest.current }) }).catch(() => {})
    }
    if (timer.current) return
    const wait = lastSent.current + GAP_MS - Date.now()
    if (wait <= 0) send(); else timer.current = setTimeout(send, wait)
  }, [slug, n, isLoggedIn])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
}
