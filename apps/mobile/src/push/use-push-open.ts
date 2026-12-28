import { useQueryClient } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { noContentSchema, pushDataSchema } from '@truyenoi/api/schemas'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { useSession } from '@/api/session'
import { kv } from '@/api/storage'
import { openHref, resolveHref } from '@/nav/href'

const LIST = '/thong-bao'
/**
 * The notices opened last, by id. Kept on the phone, because Android can start a closed app again with an old tap, and also
 * after a sign-out, because the next person must not land there. The ids are random and say nothing about anybody.
 */
const OPENED = 'push-opened'
const KEEP = 20

// While the app is in front the bell says it: no banner, no sound, nothing in the system's list.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
})

type Tap = Notifications.NotificationResponse
/** A tap whose session turned out to be over: it opens again after the sign-in, for the same person and for nobody else. */
let missed: { user: string | undefined; tap: Tap } | null = null

const openedIds = () => kv.get(OPENED)?.split(' ') ?? []

/** Opens what a tapped notice is about, and marks it as read. `again`: a missed tap, whose id is in the list already. */
async function openNotice(tap: Tap, user: string | undefined, again: boolean): Promise<void> {
  Notifications.clearLastNotificationResponse()
  const { request } = tap.notification
  const { data } = pushDataSchema.safeParse(request.content.data)
  const id = data?.id ?? request.identifier
  if (!again) {
    if (openedIds().includes(id)) return
    kv.set(OPENED, [id, ...openedIds()].slice(0, KEEP).join(' '))
  }

  const href = data && resolveHref(data.href) ? data.href : LIST
  // Not marked as read: the server sends this link when it must not name the story, and the dot is how the person finds it.
  // `navigate` like the bell, so that the list never stands on top of itself.
  if (href === LIST) return router.navigate(LIST)
  openHref(href)
  await api(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, noContentSchema, { method: 'PUT' }).catch((error: unknown) => {
    // SESSION_ENDED: the server did it, and the person signed out before the answer came.
    // The id stays in the list: Android can start the app with this tap when somebody else is in.
    if (error instanceof ApiClientError && error.status === 401 && error.code !== 'SESSION_ENDED') missed = { user, tap }
  })
}

/**
 * For the layout of the signed-in screens. The system keeps a tap until it is cleared here, so one made while the app was
 * closed or nobody was in opens as soon as somebody is.
 */
export function usePushOpen(): void {
  const queries = useQueryClient()
  const user = useSession().me?.id
  useEffect(() => {
    const refresh = () => void queries.invalidateQueries({ queryKey: qk.notifications })
    const open = (tap: Tap, again = false) => void openNotice(tap, user, again).then(refresh)
    const last = Notifications.getLastNotificationResponse()
    if (last) open(last)
    else if (missed && missed.user === user) open(missed.tap, true)
    missed = null
    const listeners = [Notifications.addNotificationResponseReceivedListener((tap) => open(tap)), Notifications.addNotificationReceivedListener(refresh)]
    return () => listeners.forEach((listener) => listener.remove())
  }, [queries, user])
}
