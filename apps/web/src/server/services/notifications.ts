import type { Notification, NotificationPage } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'
import { notFound, pageArgs, requireUser, toPaginated } from './shared'

// The notifications page shows the first 50 only; paging is for the API.
export async function listNotifications(viewerId: string | null): Promise<Notification[]> {
  const user = await requireUser(viewerId)
  return (await getRepo().listNotificationPage(user.id, { page: 1, pageSize: 50 })).rows
}

export async function pageNotifications(viewerId: string | null, page?: number): Promise<NotificationPage> {
  const user = await requireUser(viewerId)
  const p = pageArgs(page, 20, 20, 50)
  const [{ rows, total }, unread] = await Promise.all([getRepo().listNotificationPage(user.id, p), getRepo().countUnreadNotifications(user.id)])
  return { ...toPaginated(rows, total, p), unreadCount: unread }
}

// For the header bell: the layout already resolved the viewer, so no user lookup here.
export async function unreadCount(viewerId: string): Promise<number> {
  return getRepo().countUnreadNotifications(viewerId)
}

export async function markNotificationRead(viewerId: string | null, id: string): Promise<void> {
  const user = await requireUser(viewerId)
  // Someone else's id is a 404 like a missing one, so ids cannot be probed.
  if (!(await getRepo().markNotificationRead(user.id, id))) throw notFound('Không tìm thấy thông báo')
}

export async function markAllNotificationsRead(viewerId: string | null): Promise<void> {
  const user = await requireUser(viewerId)
  await getRepo().markAllNotificationsRead(user.id)
}
