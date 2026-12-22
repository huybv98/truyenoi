import { and, asc, count, desc, eq, gte, isNotNull, or, sql, type AnyColumn } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { db } from '@/server/db/client'
import { chapters, comments, reviews, stories, storyDailyViews, user } from '@/server/db/schema'
import type { DayCounts, Repo } from '@/server/repo'
import { contains, selectStories, toStoryRow } from './map'
import { insertNotice } from './notifications'

export const adminStoryMethods: Pick<Repo, 'queryAdminStories' | 'restoreStory' | 'dailyStats'> = {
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
  async dailyStats(since) {
    // since is a Vietnam day; its first instant bounds the timestamp columns so their indexes stay usable.
    const from = new Date(`${since}T00:00:00+07:00`)
    const perDay = (t: PgTable, at: AnyColumn) => {
      const day = sql<string>`to_char(${at} at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`
      return db().select({ day, n: count() }).from(t).where(and(isNotNull(at), gte(at, from))).groupBy(day)
    }
    const [users, newStories, published, newComments, newReviews, views] = await Promise.all([
      perDay(user, user.createdAt), perDay(stories, stories.createdAt), perDay(chapters, chapters.publishedAt),
      perDay(comments, comments.createdAt), perDay(reviews, reviews.createdAt),
      db().select({ day: storyDailyViews.day, n: sql<number>`sum(${storyDailyViews.views})::int` }).from(storyDailyViews)
        .where(gte(storyDailyViews.day, since)).groupBy(storyDailyViews.day),
    ])
    const days = new Map<string, DayCounts>()
    const fill = (rows: { day: string; n: number }[], k: Exclude<keyof DayCounts, 'day'>) => {
      for (const r of rows) {
        const d = days.get(r.day) ?? { day: r.day, users: 0, stories: 0, chapters: 0, comments: 0, reviews: 0, views: 0 }
        d[k] = r.n
        days.set(r.day, d)
      }
    }
    fill(users, 'users'); fill(newStories, 'stories'); fill(published, 'chapters'); fill(newComments, 'comments'); fill(newReviews, 'reviews'); fill(views, 'views')
    return [...days.values()]
  },
}
