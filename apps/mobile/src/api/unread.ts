import { useInfiniteQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { noContentSchema, notificationPageSchema } from '@truyenoi/api/schemas'
import type { Notification, NotificationPage } from '@truyenoi/api/types'
import { api } from './client'
import { useRefetchOnFocus } from './focus'
import { qk } from './queries'

const MINUTE = 60_000

/** A page with the time it was loaded: "3 giờ trước" is counted from there. */
type Pages = InfiniteData<NotificationPage & { loadedAt: number }, number>

/** The notices, page by page. The bell and the notification screen share them, so they say the same number. */
export function useNotices() {
  const queries = useQueryClient()
  const query = useInfiniteQuery({
    queryKey: qk.notifications,
    queryFn: async ({ pageParam, signal }) => {
      const page = await api(`/api/v1/me/notifications?page=${pageParam}`, notificationPageSchema, { signal })
      return { ...page, loadedAt: Date.now() }
    },
    initialPageParam: 1,
    // Not by the number of notices: those this build cannot read are missing from the page.
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: MINUTE,
  })

  /** At once, not after the server's answer. A request that fails is left: the next load shows the truth. */
  const markRead = ({ id, read }: Notification): void => {
    if (read) return
    showRead(queries, id)
    // Again when the server has it: a load that started in between may have brought the old state.
    api(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, noContentSchema, { method: 'PUT' }).then(() => showRead(queries, id), () => {})
  }
  const markAllRead = async (): Promise<void> => {
    await api('/api/v1/me/notifications/read', noContentSchema, { method: 'PUT' })
    showRead(queries, null)
  }
  /** Drops all pages but the first: loading them again would take a call for each. The number stays the newest one. */
  const trim = (): void => {
    queries.setQueryData<Pages>(qk.notifications, (data) => data && data.pages.length > 1
      ? { pages: [{ ...data.pages[0], unreadCount: data.pages.at(-1)!.unreadCount }], pageParams: data.pageParams.slice(0, 1) }
      : data)
  }
  return { ...query, markRead, markAllRead, trim }
}

/** The number on the bell. */
export function useUnread(): number {
  const { data } = useNotices()
  useRefetchOnFocus(qk.notifications, MINUTE)
  return data?.pages.at(-1)?.unreadCount ?? 0
}

/** Writes into the cached pages that one notice, or with null all of them, has been read. */
function showRead(queries: QueryClient, id: string | null): void {
  // First: an answer on its way may be older, and stopping it puts back what was there when it was asked for.
  void queries.cancelQueries({ queryKey: qk.notifications })
  queries.setQueryData<Pages>(qk.notifications, (data) => {
    if (!data) return data
    const lowered = data.pages.some((page) => page.items.some((n) => n.id === id && !n.read)) ? 1 : 0
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        unreadCount: id === null ? 0 : Math.max(0, page.unreadCount - lowered),
        items: page.items.map((n) => (id === null || n.id === id ? { ...n, read: true } : n)),
      })),
    }
  })
}
