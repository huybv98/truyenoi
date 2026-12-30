import { and, count, gte, inArray, sql, type AnyColumn } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import { db } from '@/server/db/client'
import { chapters, comments, follows, reviews, storyDailyViews } from '@/server/db/schema'
import type { Repo, StoryDayCounts } from '@/server/repo'

export const authorStatsMethods: Pick<Repo, 'storyDailyStats'> = {
  async storyDailyStats(storyIds, since) {
    if (!storyIds.length) return []
    // since is a Vietnam day; its first instant bounds the timestamp columns.
    const from = new Date(`${since}T00:00:00+07:00`)
    const perDay = (t: PgTable, storyId: PgColumn, at: AnyColumn) => {
      const day = sql<string>`to_char(${at} at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`
      return db().select({ storyId: sql<string>`${storyId}`, day, n: count() }).from(t).where(and(inArray(storyId, storyIds), gte(at, from))).groupBy(storyId, day)
    }
    const [views, newFollows, published, newComments, newReviews] = await Promise.all([
      db().select({ storyId: storyDailyViews.storyId, day: storyDailyViews.day, n: storyDailyViews.views }).from(storyDailyViews)
        .where(and(inArray(storyDailyViews.storyId, storyIds), gte(storyDailyViews.day, since))),
      perDay(follows, follows.storyId, follows.createdAt), perDay(chapters, chapters.storyId, chapters.publishedAt),
      perDay(comments, comments.storyId, comments.createdAt), perDay(reviews, reviews.storyId, reviews.createdAt),
    ])
    const out = new Map<string, StoryDayCounts>()
    const fill = (rows: { storyId: string; day: string; n: number }[], k: Exclude<keyof StoryDayCounts, 'storyId' | 'day'>) => {
      for (const { storyId, day, n } of rows) {
        const key = `${storyId}|${day}`
        const d = out.get(key) ?? { storyId, day, views: 0, follows: 0, chapters: 0, comments: 0, reviews: 0 }
        d[k] = n
        out.set(key, d)
      }
    }
    fill(views, 'views'); fill(newFollows, 'follows'); fill(published, 'chapters'); fill(newComments, 'comments'); fill(newReviews, 'reviews')
    return [...out.values()]
  },
}
