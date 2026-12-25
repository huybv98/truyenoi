import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { PROGRESS_GAP_MS, type Place } from '@truyenoi/api/reader'
import { noContentSchema } from '@truyenoi/api/schemas'
import { useCallback, useEffect, useMemo } from 'react'
import { AppState } from 'react-native'
import { onSignOut } from '@/api/auth'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

/**
 * Saves how far the person has read. Call the result with the place in chapter `n`, once it is really theirs: not before a
 * saved place is restored. It goes to the server at once, then at most every two seconds, and what still waits goes when the
 * reader is left or the app goes to the back. A place that fails to arrive is not sent again; the next one carries more.
 */
export function useReadProgress(slug: string, n: number): (place: Place) => void {
  const queries = useQueryClient()
  const sender = useMemo(() => createSender(slug, queries), [slug, queries])
  useEffect(() => {
    // It would go up as whoever signs in next.
    const stop = onSignOut(sender.drop)
    const app = AppState.addEventListener('change', (state) => { if (state !== 'active') sender.send() })
    return () => { stop(); app.remove(); sender.leave() }
  }, [sender])
  return useCallback((place: Place) => sender.report({ n, ...place }), [sender, n])
}

function createSender(slug: string, queries: QueryClient) {
  let waiting: ({ n: number } & Place) | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let sentAt = 0
  let left = false

  const drop = () => { waiting = null; clearTimeout(timer); timer = undefined }
  const send = () => {
    const place = waiting
    drop()
    if (!place) return
    sentAt = Date.now()
    api(`/api/v1/me/progress/${encodeURIComponent(slug)}`, noContentSchema, { method: 'PUT', body: JSON.stringify({ mode: 'read', ...place }) }).then(() => {
      // They name the chapter to go on with, and the server marks the notice of that chapter as read. While someone reads they
      // only become old; the one that shows again after that loads.
      for (const queryKey of [qk.story(slug), qk.library, qk.home, qk.notifications]) void queries.invalidateQueries({ queryKey, refetchType: left ? 'active' : 'none' })
    }, () => {})
  }
  return {
    drop,
    send,
    report(place: { n: number } & Place) {
      waiting = place
      // Never more than one gap, also after the phone's clock was set back.
      timer ??= setTimeout(send, Math.min(PROGRESS_GAP_MS, Math.max(0, sentAt + PROGRESS_GAP_MS - Date.now())))
    },
    leave() { left = true; send() },
  }
}
