import { randomUUID } from 'node:crypto'
import { asc, count, desc, eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

export const notificationMethods: Pick<Repo, 'listNotificationPage' | 'notifyAdmins'> = {
  async listNotificationPage(userId, p) {
    const where = eq(notifications.userId, userId)
    const [rows, [{ total }]] = await Promise.all([
      db().select({ id: notifications.id, kind: notifications.kind, text: notifications.text, href: notifications.href, read: notifications.read, createdAt: notifications.createdAt })
        .from(notifications).where(where).orderBy(desc(notifications.createdAt), asc(notifications.id))
        .limit(p.pageSize).offset((p.page - 1) * p.pageSize),
      db().select({ total: count() }).from(notifications).where(where),
    ])
    return { rows: rows.map((r) => ({ ...r, createdAt: iso(r.createdAt) })), total }
  },
  async notifyAdmins(text, href, now) {
    const admins = await db().select({ id: user.id }).from(user).where(eq(user.role, 'admin'))
    if (!admins.length) return
    await db().insert(notifications).values(admins.map((a) => ({ id: randomUUID(), userId: a.id, kind: 'system' as const, text, href, createdAt: new Date(now) })))
  },
}
