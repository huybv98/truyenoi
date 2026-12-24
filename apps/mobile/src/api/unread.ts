import { useQuery } from '@tanstack/react-query'
import { notificationPageSchema } from '@truyenoi/api/schemas'
import { api } from './client'
import { useRefetchOnFocus } from './focus'
import { qk } from './queries'

/** The number on the bell. */
export function useUnread(): number {
  const { data } = useQuery({
    queryKey: qk.notifications,
    queryFn: ({ signal }) => api('/api/v1/me/notifications', notificationPageSchema, { signal }),
    staleTime: 60_000,
  })
  useRefetchOnFocus(qk.notifications)
  return data?.unreadCount ?? 0
}
