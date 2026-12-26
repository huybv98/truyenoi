import { useQueryClient } from '@tanstack/react-query'
import { noContentSchema, pushDataSchema } from '@truyenoi/api/schemas'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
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

/** Opens what a tapped notice is about, and marks it as read. */
async function openNotice({ notification: { request } }: Notifications.NotificationResponse): Promise<void> {
  Notifications.clearLastNotificationResponse()
  const { data } = pushDataSchema.safeParse(request.content.data)
  const id = data?.id ?? request.identifier
  const opened = kv.get(OPENED)?.split(' ') ?? []
  if (opened.includes(id)) return
  kv.set(OPENED, [id, ...opened].slice(0, KEEP).join(' '))

  const href = data && resolveHref(data.href) ? data.href : LIST
  // Not marked as read: the server sends this link when it must not name the story, and the dot is how the person finds it.
  // `navigate` like the bell, so that the list never stands on top of itself.
  if (href === LIST) return router.navigate(LIST)
  openHref(href)
  await api(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, noContentSchema, { method: 'PUT' }).catch(() => {})
}

/**
 * For the layout of the signed-in screens. The system keeps a tap until it is cleared here, so one made while the app was
 * closed or nobody was in opens as soon as somebody is; a sign-out clears it (src/push/register.ts).
 */
export function usePushOpen(): void {
  const queries = useQueryClient()
  useEffect(() => {
    const refresh = () => void queries.invalidateQueries({ queryKey: qk.notifications })
    const open = (response: Notifications.NotificationResponse) => void openNotice(response).then(refresh)
    const last = Notifications.getLastNotificationResponse()
    if (last) open(last)
    const listeners = [Notifications.addNotificationResponseReceivedListener(open), Notifications.addNotificationReceivedListener(refresh)]
    return () => listeners.forEach((listener) => listener.remove())
  }, [queries])
}
