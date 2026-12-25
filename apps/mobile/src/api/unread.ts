import { useInfiniteQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { noContentSchema, notificationPageSchema } from '@truyenoi/api/schemas'
import type { Notification, NotificationPage } from '@truyenoi/api/types'
import { api } from './client'
import { useRefetchOnFocus } from './focus'
import { qk } from './queries'

const MINUTE = 60_000

/** A page with the time it was loaded: "3 giờ trước" is counted from there. */
type Pages = InfiniteData<NotificationPage & { loadedAt: number }, number>

/** Not spread and not read here: React Query renders a component again for the fields it has read, and the bell reads one. */
function useNoticesQuery() {
  return useInfiniteQuery({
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
}

/** The notices, page by page. The bell and the notification screen share them, so they say the same number. */
export function useNotices() {
  const queries = useQueryClient()
  const query = useNoticesQuery()
  const loadAgain = (): void => void queries.refetchQueries({ queryKey: qk.notifications, exact: true })

  /** At once, not after the server's answer. A request that fails is left: the next load shows the truth. */
  const markRead = ({ id, read }: Notification): void => {
    if (read) return
    const stopped = showRead(queries, id)
    api(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, noContentSchema, { method: 'PUT' }).then(
      // Written again: a load that started in between may have brought the old state.
      () => { if (showRead(queries, id) || stopped) loadAgain() },
      () => { if (stopped) loadAgain() },
    )
  }
  const markAllRead = async (): Promise<void> => {
    await api('/api/v1/me/notifications/read', noContentSchema, { method: 'PUT' })
    if (showRead(queries, null)) loadAgain()
  }
  /** Drops all pages but the first: loading them again would take a call for each. The number stays the newest one. */
  const trim = (): void => rewrite(queries, (data) => data.pages.length > 1
    ? { pages: [{ ...data.pages[0], unreadCount: data.pages.at(-1)!.unreadCount }], pageParams: data.pageParams.slice(0, 1) }
    : null)
  return { query, markRead, markAllRead, trim }
}

/** The number on the bell. */
export function useUnread(): number {
  const { data } = useNoticesQuery()
  useRefetchOnFocus(qk.notifications, MINUTE)
  return data?.pages.at(-1)?.unreadCount ?? 0
}

/** Changes the cached pages without passing them off as loaded now; null from `change` leaves them alone. */
function rewrite(queries: QueryClient, change: (data: Pages) => Pages | null): void {
  const state = queries.getQueryState<Pages>(qk.notifications)
  const data = state?.data && change(state.data)
  if (!state || !data) return
  queries.setQueryData<Pages>(qk.notifications, data, { updatedAt: state.dataUpdatedAt })
  // Every write clears this mark, also with the old time.
  if (state.isInvalidated) void queries.invalidateQueries({ queryKey: qk.notifications, refetchType: 'none' })
}

/**
 * Writes into the cached pages that one notice, or with null all of them, has been read. True when that stopped a load which
 * nobody else makes again; a stopped next page is asked for by the list itself.
 */
function showRead(queries: QueryClient, id: string | null): boolean {
  const now = queries.getQueryState(qk.notifications)
  const stopped = now?.fetchStatus === 'fetching' && !now.fetchMeta?.fetchMore
  // First: an answer on its way may be older, and stopping it puts back what was there when it was asked for.
  void queries.cancelQueries({ queryKey: qk.notifications })
  rewrite(queries, (data) => {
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
  return stopped
}
