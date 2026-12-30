import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, isNull, type SQL } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { authorApplications, user } from '@/server/db/schema'
import type { ApplicationRow, Repo } from '@/server/repo'
import { conflictOn, iso } from './map'
import { insertNotice } from './notifications'

type ApplicationSel = typeof authorApplications.$inferSelect
const toRow = ({ createdAt, decidedAt, ...r }: ApplicationSel): ApplicationRow => ({ ...r, createdAt: iso(createdAt), decidedAt: decidedAt && iso(decidedAt) })

async function findBy(where: SQL, newest = false): Promise<ApplicationRow | null> {
  const [r] = await db().select().from(authorApplications).where(where)
    .orderBy(newest ? desc(authorApplications.createdAt) : asc(authorApplications.createdAt)).limit(1)
  return r ? toRow(r) : null
}

type ApplicationMethods = Pick<Repo, 'findLatestApplication' | 'findApplication' | 'insertApplication' | 'queryApplications' | 'decideApplication'>

export const applicationMethods: ApplicationMethods = {
  findLatestApplication: (userId) => findBy(eq(authorApplications.userId, userId), true),
  findApplication: (id) => findBy(eq(authorApplications.id, id)),
  async insertApplication(a) {
    const [r] = await db().insert(authorApplications)
      .values({ id: randomUUID(), userId: a.userId, penName: a.penName, intro: a.intro, sampleUrl: a.sampleUrl, createdAt: new Date(a.now) })
      .returning()
      .catch(conflictOn('author_applications_one_pending', 'Bạn đã có một đơn đang chờ duyệt'))
    return toRow(r)
  },
  async queryApplications(o) {
    const where = o.status ? eq(authorApplications.status, o.status) : undefined
    const [rows, [{ total }]] = await Promise.all([
      db().select({ a: authorApplications, name: user.name, email: user.email }).from(authorApplications)
        .innerJoin(user, eq(user.id, authorApplications.userId)).where(where)
        .orderBy(asc(authorApplications.createdAt), asc(authorApplications.id)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(authorApplications).where(where),
    ])
    return { rows: rows.map((r) => ({ ...toRow(r.a), user: { name: r.name, email: r.email } })), total }
  },
  // The pending check is in the UPDATE itself, so of two admins deciding at once only one changes the role and notifies.
  async decideApplication(id, d) {
    return db().transaction(async (tx) => {
      const [r] = await tx.update(authorApplications).set({ status: d.status, note: d.note, decidedAt: new Date(d.now), decidedBy: d.by })
        .where(and(eq(authorApplications.id, id), eq(authorApplications.status, 'pending'))).returning({ userId: authorApplications.userId })
      if (!r) return false
      if (d.status === 'approved') {
        // Only a reader is promoted: a user made mod or admin while the application waited keeps that role.
        await tx.update(user).set({ role: 'author', updatedAt: new Date(d.now) }).where(and(eq(user.id, r.userId), eq(user.role, 'reader')))
      }
      if (d.authorName) await tx.update(user).set({ authorName: d.authorName }).where(and(eq(user.id, r.userId), isNull(user.authorName)))
      await insertNotice(tx, d.notice)
      return true
    })
  },
}
