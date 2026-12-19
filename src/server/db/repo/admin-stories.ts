import { and, asc, count, desc, eq, or } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { stories } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { contains, selectStories, toStoryRow } from './map'
import { insertNotice } from './notifications'

export const adminStoryMethods: Pick<Repo, 'queryAdminStories' | 'restoreStory'> = {
  async queryAdminStories(o) {
    const where = and(
      o.nq ? or(contains(stories.titleNorm, o.nq), contains(stories.authorNorm, o.nq)) : undefined,
      o.moderation ? eq(stories.moderation, o.moderation) : undefined,
      o.note === undefined ? undefined : eq(stories.moderationNote, o.note),
      o.adult === undefined ? undefined : eq(stories.adult, o.adult),
    )
    const [rows, [{ total }]] = await Promise.all([
      selectStories().where(where).orderBy(desc(stories.createdAt), asc(stories.seq)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(stories).where(where),
    ])
    return { rows: rows.map(toStoryRow), total }
  },
  // The state check is in the UPDATE itself, so of two admins restoring at once only one changes the row and notifies.
  async restoreStory(id, d) {
    return db().transaction(async (tx) => {
      const rows = await tx.update(stories).set({ moderation: 'approved', moderationNote: null })
        .where(and(eq(stories.id, id), eq(stories.moderation, 'rejected'), eq(stories.moderationNote, d.note))).returning({ id: stories.id })
      if (!rows.length) return false
      if (d.notice) await insertNotice(tx, d.notice)
      return true
    })
  },
}
