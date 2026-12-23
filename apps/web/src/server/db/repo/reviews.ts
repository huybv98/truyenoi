import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, type Db } from '@/server/db/client'
import { reviewReports, reviews, stories, user } from '@/server/db/schema'
import type { Repo, ReviewRow } from '@/server/repo'
import { mediaUrl } from '@/server/media-url'
import { notBlockedBy } from './blocks'
import { iso } from './map'
import { lockStory } from './stories'

type ReviewMethods = Pick<Repo, 'listReviewPage' | 'findReview' | 'findReviewById' | 'saveReview' | 'deleteReview' | 'insertReviewReport'>

// Name and avatar come from the user row, as for comments.
const selectReviews = (tx: Db = db()) => tx
  .select({
    id: reviews.id, storyId: reviews.storyId, stars: reviews.stars, body: reviews.body, createdAt: reviews.createdAt, updatedAt: reviews.updatedAt,
    userId: user.id, userName: user.name, userImage: user.image, userAvatarKey: user.avatarKey,
  })
  .from(reviews).innerJoin(user, eq(user.id, reviews.userId))
type ReviewSel = Awaited<ReturnType<typeof selectReviews>>[number]

const toReviewRow = ({ userId, userName, userImage, userAvatarKey, createdAt, updatedAt, ...r }: ReviewSel): ReviewRow =>
  ({ ...r, user: { id: userId, name: userName, avatarUrl: userAvatarKey ? mediaUrl(userAvatarKey) : userImage }, createdAt: iso(createdAt), updatedAt: iso(updatedAt) })

const one = async (q: Promise<ReviewSel[]>) => {
  const [r] = await q
  return r ? toReviewRow(r) : null
}
const byUser = (storyId: string, userId: string) => and(eq(reviews.storyId, storyId), eq(reviews.userId, userId))

// Re-aggregated rather than adjusted by the change, so the numbers cannot drift from the rows. The caller holds the story locks,
// so this statement's snapshot already sees every review committed by an earlier writer.
// Float division, like mock mode's sum / count, so both give the same double.
// Plain "stories.id" for the outer row: inside the subqueries it must not bind to the reviews table.
export async function recount(tx: Db, storyIds: string[]) {
  if (!storyIds.length) return
  await tx.update(stories).set({
    rating: sql`coalesce((select sum(r.stars)::float8 / count(*) from reviews r where r.story_id = stories.id), 0)`,
    ratingCount: sql`(select count(*) from reviews r where r.story_id = stories.id)`,
  }).where(inArray(stories.id, storyIds))
}

export const reviewMethods: ReviewMethods = {
  async listReviewPage(storyId, p) {
    const where = and(eq(reviews.storyId, storyId), notBlockedBy(p.viewerId, reviews.userId))
    const [rows, [{ total }]] = await Promise.all([
      selectReviews().where(where).orderBy(desc(reviews.updatedAt), asc(reviews.id)).limit(p.pageSize).offset((p.page - 1) * p.pageSize),
      db().select({ total: count() }).from(reviews).where(where),
    ])
    return { rows: rows.map(toReviewRow), total }
  },
  findReview: (storyId, userId) => one(selectReviews().where(byUser(storyId, userId)).limit(1)),
  findReviewById: (id) => one(selectReviews().where(eq(reviews.id, id)).limit(1)),
  async saveReview(r) {
    const now = new Date(r.now)
    return db().transaction(async (tx) => {
      await lockStory(tx, r.storyId)
      await tx.insert(reviews).values({ id: randomUUID(), storyId: r.storyId, userId: r.user.id, stars: r.stars, body: r.body, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: [reviews.storyId, reviews.userId], set: { stars: r.stars, body: r.body, updatedAt: now } })
      await recount(tx, [r.storyId])
      const row = await one(selectReviews(tx).where(byUser(r.storyId, r.user.id)).limit(1))
      if (!row) throw new Error('saveReview: row missing after upsert')
      return row
    })
  },
  async deleteReview(storyId, userId) {
    await db().transaction(async (tx) => {
      await lockStory(tx, storyId)
      const gone = await tx.delete(reviews).where(byUser(storyId, userId)).returning({ id: reviews.id })
      if (gone.length) await recount(tx, [storyId])
    })
  },
  async insertReviewReport(r) {
    await db().insert(reviewReports).values({ ...r, createdAt: new Date(r.createdAt) }).onConflictDoNothing()
  },
}
