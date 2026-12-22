import { randomUUID } from 'node:crypto'
import { and, asc, count, eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { copyrightClaims, stories } from '@/server/db/schema'
import type { ClaimRow, Repo } from '@/server/repo'
import { iso } from './map'
import { insertNotice } from './notifications'

type ClaimSel = typeof copyrightClaims.$inferSelect
const toRow = ({ createdAt, decidedAt, ...r }: ClaimSel): ClaimRow => ({ ...r, createdAt: iso(createdAt), decidedAt: decidedAt && iso(decidedAt) })

export const claimMethods: Pick<Repo, 'insertClaim' | 'findClaim' | 'queryClaims' | 'decideClaim'> = {
  async insertClaim({ now, ...c }) {
    const [r] = await db().insert(copyrightClaims).values({ id: randomUUID(), ...c, createdAt: new Date(now) }).returning()
    return toRow(r)
  },
  async findClaim(id) {
    const [r] = await db().select().from(copyrightClaims).where(eq(copyrightClaims.id, id))
    return r ? toRow(r) : null
  },
  async queryClaims(o) {
    const where = eq(copyrightClaims.status, o.status)
    const [rows, [{ total }]] = await Promise.all([
      db().select({ c: copyrightClaims, slug: stories.slug, title: stories.title }).from(copyrightClaims)
        .innerJoin(stories, eq(stories.id, copyrightClaims.storyId)).where(where)
        .orderBy(asc(copyrightClaims.createdAt), asc(copyrightClaims.id)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(copyrightClaims).where(where),
    ])
    return { rows: rows.map((r) => ({ ...toRow(r.c), story: { slug: r.slug, title: r.title } })), total }
  },
  // The open check is in the UPDATE itself, so of two admins deciding at once only one takes the story down and notifies.
  async decideClaim(id, d) {
    return db().transaction(async (tx) => {
      const decided = { status: d.status, decidedAt: new Date(d.now), decidedBy: d.by }
      const [r] = await tx.update(copyrightClaims).set(decided)
        .where(and(eq(copyrightClaims.id, id), eq(copyrightClaims.status, 'open'))).returning({ storyId: copyrightClaims.storyId })
      if (!r) return false
      if (d.status === 'removed') {
        await tx.update(stories).set({ moderation: 'rejected', moderationNote: d.note }).where(eq(stories.id, r.storyId))
        await tx.update(copyrightClaims).set(decided).where(and(eq(copyrightClaims.storyId, r.storyId), eq(copyrightClaims.status, 'open')))
      }
      if (d.notice) await insertNotice(tx, d.notice)
      return true
    })
  },
}
