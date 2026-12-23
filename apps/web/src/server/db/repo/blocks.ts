import { and, asc, count, desc, eq, sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { AppError } from '@truyenoi/api/errors'
import { db } from '@/server/db/client'
import { user, userBlocks } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso, missingOn } from './map'
import { avatarOf } from './users'

const MAX_BLOCKED = 500

// For a where clause: keeps rows whose writer (a user id column) this viewer has not blocked. Guests block no one.
export const notBlockedBy = (viewerId: string | null, writer: SQLWrapper): SQL | undefined =>
  viewerId === null ? undefined : sql`not exists (select 1 from ${userBlocks} where ${userBlocks.userId} = ${viewerId} and ${userBlocks.blockedId} = ${writer})`

const pair = (userId: string, blockedId: string) => and(eq(userBlocks.userId, userId), eq(userBlocks.blockedId, blockedId))

export const blockMethods: Pick<Repo, 'setBlocked' | 'listBlocked' | 'isBlocked'> = {
  async setBlocked(userId, blockedId, on, now) {
    if (!on) {
      await db().delete(userBlocks).where(pair(userId, blockedId))
      return
    }
    await db().transaction(async (tx) => {
      // The row lock orders one person's requests, so two at once cannot both take the last place. Not 'for update': the
      // insert's foreign key share-locks the other person's row, so two people blocking each other would deadlock.
      await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('no key update')
      const [had] = await tx.select({ id: userBlocks.blockedId }).from(userBlocks).where(pair(userId, blockedId))
      if (had) return
      const [{ total }] = await tx.select({ total: count() }).from(userBlocks).where(eq(userBlocks.userId, userId))
      if (total >= MAX_BLOCKED) throw new AppError('CONFLICT', 409, `Bạn đã chặn tối đa ${MAX_BLOCKED} người`)
      await tx.insert(userBlocks).values({ userId, blockedId, createdAt: new Date(now) })
    }).catch(missingOn('user_blocks_blocked_id_user_id_fk', 'Không tìm thấy người dùng'))
  },
  async listBlocked(userId) {
    const rows = await db().select({ id: user.id, name: user.name, image: user.image, avatarKey: user.avatarKey, createdAt: userBlocks.createdAt })
      .from(userBlocks).innerJoin(user, eq(user.id, userBlocks.blockedId)).where(eq(userBlocks.userId, userId))
      .orderBy(desc(userBlocks.createdAt), asc(user.id))
    return rows.map((r) => ({ id: r.id, name: r.name, avatarUrl: avatarOf(r.avatarKey, r.image), blockedAt: iso(r.createdAt) }))
  },
  async isBlocked(userId, byId) {
    return (await db().select({ id: userBlocks.blockedId }).from(userBlocks).where(pair(byId, userId))).length > 0
  },
}
