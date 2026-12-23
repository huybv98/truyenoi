import { and, asc, eq, isNull, lte, or, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { follows, readingProgress, stories } from '@/server/db/schema'
import type { ProgressRow, Repo } from '@/server/repo'
import { iso } from './map'
import { lockStory } from './stories'

type LibraryMethods = Pick<Repo, 'isFollowing' | 'setFollowing' | 'listFollowing' | 'getProgress' | 'setProgress' | 'advanceProgress' | 'listProgress'>

const followOf = (userId: string, storyId: string) => and(eq(follows.userId, userId), eq(follows.storyId, storyId))
const progressCols = { readN: readingProgress.readN, readOffset: readingProgress.readOffset, readPage: readingProgress.readPage, listenN: readingProgress.listenN, listenPositionSec: readingProgress.listenPositionSec, lastReadAt: readingProgress.lastReadAt }
const toProgress = (r: { readN: number | null; readOffset: number | null; readPage: number | null; listenN: number | null; listenPositionSec: number | null; lastReadAt: Date | null }): ProgressRow =>
  ({ read: r.readN, readOffset: r.readOffset, readPage: r.readPage, listen: r.listenN, listenPositionSec: r.listenPositionSec, lastReadAt: r.lastReadAt && iso(r.lastReadAt) })

export const libraryMethods: LibraryMethods = {
  async isFollowing(userId, storyId) {
    return (await db().select({ s: follows.storyId }).from(follows).where(followOf(userId, storyId))).length > 0
  },
  // The follow row decides whether anything changed, so a double click or a stale unfollow never moves the counter twice.
  async setFollowing(userId, storyId, on) {
    await db().transaction(async (tx) => {
      // Before the follow row, as in account deletion: the other way round the two would wait for each other.
      await lockStory(tx, storyId)
      const changed = on
        ? await tx.insert(follows).values({ userId, storyId }).onConflictDoNothing().returning({ s: follows.storyId })
        : await tx.delete(follows).where(followOf(userId, storyId)).returning({ s: follows.storyId })
      if (changed.length) {
        await tx.update(stories)
          .set({ followers: on ? sql`${stories.followers} + 1` : sql`greatest(${stories.followers} - 1, 0)` })
          .where(eq(stories.id, storyId))
      }
    })
  },
  async listFollowing(userId) {
    return (await db().select({ s: follows.storyId }).from(follows).where(eq(follows.userId, userId)).orderBy(asc(follows.createdAt), asc(follows.storyId))).map((r) => r.s)
  },
  async getProgress(userId, storyId) {
    const [r] = await db().select(progressCols).from(readingProgress).where(and(eq(readingProgress.userId, userId), eq(readingProgress.storyId, storyId)))
    return r ? toProgress(r) : null
  },
  async setProgress(userId, storyId, p) {
    const set = { readN: p.read, readOffset: p.readOffset, readPage: p.readPage, listenN: p.listen, listenPositionSec: p.listenPositionSec, lastReadAt: p.lastReadAt === null ? null : new Date(p.lastReadAt) }
    await db().insert(readingProgress).values({ userId, storyId, ...set })
      .onConflictDoUpdate({ target: [readingProgress.userId, readingProgress.storyId], set })
  },
  // A single upsert: concurrent read and listen saves each touch only their own columns, and the row lock taken by
  // ON CONFLICT makes the no-backwards check see the other save's value.
  async advanceProgress(userId, storyId, p) {
    const at = new Date(p.at)
    const [col, set] = p.mode === 'read'
      ? [readingProgress.readN, { readN: p.n, readOffset: p.offset, readPage: p.page, lastReadAt: at }]
      : [readingProgress.listenN, { listenN: p.n, listenPositionSec: p.positionSec, lastReadAt: at }]
    await db().insert(readingProgress).values({ userId, storyId, ...set })
      .onConflictDoUpdate({ target: [readingProgress.userId, readingProgress.storyId], set, ...(!p.force && { setWhere: or(isNull(col), lte(col, p.n)) }) })
  },
  async listProgress(userId) {
    const rows = await db().select({ storyId: readingProgress.storyId, ...progressCols }).from(readingProgress).where(eq(readingProgress.userId, userId))
    return rows.map(({ storyId, ...r }) => ({ storyId, progress: toProgress(r) }))
  },
}
