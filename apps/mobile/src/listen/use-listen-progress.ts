import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { LISTEN_SAVE_MS } from '@truyenoi/api/listen'
import { noContentSchema } from '@truyenoi/api/schemas'
import { useEffect, useMemo } from 'react'
import { AppState } from 'react-native'
import { onSignOut } from '@/api/auth'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

export type ListenProgress = ReturnType<typeof createSender>

/**
 * Saves how far the person has listened. `report` takes the second in a chapter while it plays; it goes to the server every ten
 * seconds, and with `send`: call that when the sound stops. The rest goes when the app leaves the front. Reading has a sender
 * and columns of its own on the server, so the two never overwrite each other.
 */
export function useListenProgress(): ListenProgress {
  const queries = useQueryClient()
  const sender = useMemo(() => createSender(queries), [queries])
  useEffect(() => {
    // It would go up as whoever signs in next.
    const stop = onSignOut(sender.drop)
    const app = AppState.addEventListener('change', (state) => { if (state !== 'active') sender.send() })
    return () => { stop(); app.remove(); sender.send() }
  }, [sender])
  return sender
}

function createSender(queries: QueryClient) {
  let waiting: { slug: string; n: number; positionSec: number } | null = null
  let since = 0
  /** The chapter that the server has. */
  let known = ''

  const send = () => {
    const place = waiting
    waiting = null
    if (!place) return
    const { slug, n, positionSec } = place
    api(`/api/v1/me/progress/${encodeURIComponent(slug)}`, noContentSchema, { method: 'PUT', body: JSON.stringify({ mode: 'listen', n, positionSec }) }).then(() => {
      // They name the chapter to go on with, and the server marks its notice as read; so what is on the screen loads again
      // only for another chapter.
      const refetchType = known === `${slug}/${n}` ? 'none' : 'active'
      known = `${slug}/${n}`
      for (const queryKey of [qk.story(slug), qk.library, qk.home, qk.notifications]) void queries.invalidateQueries({ queryKey, refetchType })
    }, () => {})
  }
  return {
    send,
    drop: () => { waiting = null },
    report(slug: string, n: number, sec: number) {
      // The place in one chapter never takes that of another away.
      if (waiting && (waiting.slug !== slug || waiting.n !== n)) send()
      // By the clock, at an event of the phone: a timer would stand still in the background.
      const now = Date.now()
      if (!waiting) since = now
      waiting = { slug, n, positionSec: Math.floor(sec) }
      if (Math.abs(now - since) >= LISTEN_SAVE_MS) send()
    },
  }
}
