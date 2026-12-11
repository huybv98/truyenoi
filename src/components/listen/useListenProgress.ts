import { useCallback, useEffect, useRef } from 'react'
import { z } from 'zod'
import { apiFetch } from '@/lib/api/client'

const EVERY_MS = 10_000

// Logged in only: guests keep no listen position. Flushes with keepalive when the chapter changes, on unmount, pagehide and tab hide.
export function useListenProgress(slug: string, n: number, isLoggedIn: boolean, playing: boolean) {
  const pos = useRef(0)
  const dirty = useRef(false)
  const state = useRef({ slug, n })
  useEffect(() => { state.current = { slug, n } }, [slug, n])

  const send = useCallback((keepalive: boolean) => {
    if (!isLoggedIn || !dirty.current) return
    dirty.current = false
    const { slug: s, n: c } = state.current
    apiFetch(`/api/v1/me/progress/${s}`, z.undefined(), { method: 'PUT', keepalive, body: JSON.stringify({ mode: 'listen', n: c, positionSec: Math.floor(pos.current) }) }).catch(() => {})
  }, [isLoggedIn])

  const report = useCallback((sec: number) => { pos.current = sec; dirty.current = true }, [])

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => send(false), EVERY_MS)
    return () => clearInterval(id)
  }, [playing, send])

  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') send(true) }
    const leave = () => send(true)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [send])
  // Cleanup runs before the new n's effect, so state.current still holds the old chapter.
  useEffect(() => () => send(true), [n, send])

  return { report, save: send }
}
