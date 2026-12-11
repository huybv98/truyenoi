import type { Notification } from '@/lib/api/types'
import { getRepo } from '@/server/repo'
import { requireUser } from './shared'

export async function listNotifications(viewerId: string | null): Promise<Notification[]> {
  const user = await requireUser(viewerId)
  return (await getRepo().listNotifications(user.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
