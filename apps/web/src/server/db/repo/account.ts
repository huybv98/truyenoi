import { setTimeout as sleep } from 'node:timers/promises'
import { DrizzleQueryError, eq, sql } from 'drizzle-orm'
import { DatabaseError } from 'pg'
import { AppError } from '@truyenoi/api/errors'
import { ADMIN_KEPT_MESSAGE } from '@/server/auth-policy'
import { db, type Db } from '@/server/db/client'
import { commentLikes, comments, follows, reviews, stories, user, verification } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { recount } from './reviews'
import { removeStory } from './stories'
import { releaseKeys } from './uploads'

// One array parameter, as in uploads.ts: a long-time reader's likes must not run into Postgres' bind-parameter limit.
const anyOf = (ids: string[]) => sql`any(${sql.param(ids)}::text[])`

// Every story that holds a row of this user, or that they own.
const touchedStories = (userId: string) => sql`select story_id as id from comments where user_id = ${userId}
  union select c.story_id from comment_likes l join comments c on c.id = l.comment_id where l.user_id = ${userId}
  union select story_id from reviews where user_id = ${userId}
  union select story_id from follows where user_id = ${userId}
  union select id from stories where owner_id = ${userId}`

// Locks chapters, then stories in id order, then the user: the order the other writers take them in (publishing locks a chapter
// before its story; comments, follows, reviews, merges and new-chapter notices lock the story before a user). The user row is
// never waited for: some writers hold it while they wait for a story. null: try again, every lock is released first.
async function deleteOnce(tx: Db, userId: string): Promise<boolean | null> {
  await tx.execute(sql`select 1 from chapters where story_id in (select id from stories where owner_id = ${userId}) order by id for update`)
  const locked = await tx.execute<{ id: string }>(sql`select id from stories where id in (${touchedStories(userId)}) order by id for update`)
  const [me] = await tx.select({ avatarKey: user.avatarKey, role: user.role }).from(user).where(eq(user.id, userId)).for('update', { skipLocked: true })
  if (!me) return (await tx.select({ id: user.id }).from(user).where(eq(user.id, userId))).length ? null : false
  // Read under the lock: they can have become an admin since the service looked.
  if (me.role === 'admin') throw new AppError('CONFLICT', 409, ADMIN_KEPT_MESSAGE)
  // From here the foreign keys stop any new row of this user. One that came in before the lock may be on a story not locked yet.
  const held = new Set(locked.rows.map((s) => s.id))
  if ((await tx.execute<{ id: string }>(touchedStories(userId))).rows.some((s) => !held.has(s.id))) return null

  for (const s of await tx.select({ id: stories.id }).from(stories).where(eq(stories.ownerId, userId))) await removeStory(tx, s.id)
  const liked = await tx.delete(commentLikes).where(eq(commentLikes.userId, userId)).returning({ id: commentLikes.commentId })
  const reviewed = await tx.delete(reviews).where(eq(reviews.userId, userId)).returning({ id: reviews.storyId })
  const followed = await tx.delete(follows).where(eq(follows.userId, userId)).returning({ id: follows.storyId })
  // Replies under these comments go by FK cascade, whoever wrote them.
  const commented = await tx.delete(comments).where(eq(comments.userId, userId)).returning({ id: comments.storyId })
  // Password-reset tokens and account-link states name the user in value, without a foreign key.
  await tx.delete(verification).where(sql`strpos(${verification.value}, ${userId}) > 0`)
  // Everything else is a foreign key that cascades, or is set to null (claims they sent or decided, applications they decided).
  await tx.delete(user).where(eq(user.id, userId))
  await releaseKeys(tx, [me.avatarKey])

  const idsOf = (rows: { id: string }[]) => [...new Set(rows.map((r) => r.id))]
  await recount(tx, idsOf(reviewed))
  await tx.execute(sql`update stories set followers = (select count(*) from follows f where f.story_id = stories.id) where id = ${anyOf(idsOf(followed))}`)
  await tx.execute(sql`update stories set comment_count = (select count(*) from comments c where c.story_id = stories.id) where id = ${anyOf(idsOf(commented))}`)
  // A like takes no story lock, so lock the comments first: the count then sees every like committed before.
  const likedIds = anyOf(idsOf(liked))
  await tx.execute(sql`select 1 from comments where id = ${likedIds} order by id for update`)
  await tx.execute(sql`update comments set likes = (select count(*) from comment_likes l where l.comment_id = comments.id) where id = ${likedIds}`)
  return true
}

const isDeadlock = (e: unknown) => e instanceof DrizzleQueryError && e.cause instanceof DatabaseError && e.cause.code === '40P01'

const ATTEMPTS = 40
const RETRY_MS = 50

export const accountMethods: Pick<Repo, 'deleteAccount'> = {
  async deleteAccount(userId) {
    for (let i = 0; i < ATTEMPTS; i++) {
      // A few rare writers lock in another order (an admin deciding a claim); as the deadlock's victim nothing was deleted yet.
      const done = await db().transaction((tx) => deleteOnce(tx, userId)).catch((e: unknown) => { if (isDeadlock(e)) return null; throw e })
      if (done !== null) return done
      await sleep(RETRY_MS)
    }
    throw new Error('deleteAccount: the account stays busy')
  },
}
