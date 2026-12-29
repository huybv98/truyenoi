import { and, asc, desc, eq, exists, gt, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { withStory } from './push'

const MAX_ITEMS = 20

// What a digest covers; needs `user` in the query. A null digest_at (off) matches nothing.
const due = (now: string) => and(
  eq(notifications.userId, user.id), eq(notifications.read, false), gt(notifications.createdAt, user.digestAt),
  lte(notifications.createdAt, new Date(now)), sql`${notifications.kind} <> all(${user.mutedKinds})`,
)

export const digestMethods: Pick<Repo, 'listDigests' | 'finishDigest'> = {
  async listDigests(limit, now) {
    const people = await db().select({ userId: user.id, email: user.email }).from(user)
      .where(and(isNotNull(user.digestAt), user.emailVerified, isNull(user.bannedAt), exists(db().select({ one: sql`1` }).from(notifications).where(due(now)))))
      .orderBy(asc(user.digestAt), asc(user.id)).limit(limit)
    if (!people.length) return []
    const ranked = db().select({
      userId: notifications.userId, kind: notifications.kind, text: notifications.text, href: notifications.href,
      rank: sql<number>`row_number() over (partition by ${notifications.userId} order by ${desc(notifications.createdAt)}, ${desc(notifications.id)})`.mapWith(Number).as('rank'),
      total: sql<number>`count(*) over (partition by ${notifications.userId})`.mapWith(Number).as('total'),
    }).from(notifications).innerJoin(user, due(now)).where(inArray(user.id, people.map((p) => p.userId))).as('ranked')
    const rows = await withStory(db(), await db().select().from(ranked).where(lte(ranked.rank, MAX_ITEMS)).orderBy(asc(ranked.rank)))
    // A notice read between the two queries can leave a person with nothing to send.
    return people.flatMap((p) => {
      const mine = rows.filter((r) => r.userId === p.userId)
      return mine.length ? [{ ...p, total: mine[0].total, items: mine.map(({ kind, text, href, storyVisible }) => ({ kind, text, href, storyVisible })) }] : []
    })
  },
  async finishDigest(userId, at) {
    await db().update(user).set({ digestAt: new Date(at) }).where(and(eq(user.id, userId), isNotNull(user.digestAt)))
  },
}
