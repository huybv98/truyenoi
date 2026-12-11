import type { Notification, Paginated } from '@/lib/api/types'
import { getRepo } from '@/server/repo'
import { pageArgs, requireUser, toPaginated } from './shared'

// The notifications page shows the first 50 only; paging is for the API.
export async function listNotifications(viewerId: string | null): Promise<Notification[]> {
  const user = await requireUser(viewerId)
  return (await getRepo().listNotificationPage(user.id, { page: 1, pageSize: 50 })).rows
}

export async function pageNotifications(viewerId: string | null, page?: number): Promise<Paginated<Notification>> {
  const user = await requireUser(viewerId)
  const p = pageArgs(page, 20, 20, 50)
  const { rows, total } = await getRepo().listNotificationPage(user.id, p)
  return toPaginated(rows, total, p)
}
