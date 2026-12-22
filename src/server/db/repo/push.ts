import { and, desc, eq, notInArray } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { pushSubscriptions, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

type PushMethods = Pick<Repo, 'getNotifySettings' | 'saveNotifySettings' | 'savePushSubscription' | 'deletePushSubscription'>

const MAX_DEVICES = 10

export const pushMethods: PushMethods = {
  async getNotifySettings(userId) {
    const [r] = await db().select({ mutedKinds: user.mutedKinds, digestAt: user.digestAt, emailVerified: user.emailVerified }).from(user).where(eq(user.id, userId))
    return r ? { ...r, digestAt: r.digestAt && iso(r.digestAt) } : null
  },
  async saveNotifySettings(userId, p) {
    await db().update(user).set({
      updatedAt: new Date(), ...(p.mutedKinds && { mutedKinds: p.mutedKinds }),
      ...(p.digestAt !== undefined && { digestAt: p.digestAt === null ? null : new Date(p.digestAt) }),
    }).where(eq(user.id, userId))
  },
  async savePushSubscription({ endpoint, now, ...rest }) {
    const row = { ...rest, createdAt: new Date(now) }
    await db().transaction(async (tx) => {
      await tx.insert(pushSubscriptions).values({ endpoint, ...row }).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row })
      const mine = eq(pushSubscriptions.userId, rest.userId)
      const keep = tx.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions).where(mine).orderBy(desc(pushSubscriptions.createdAt)).limit(MAX_DEVICES)
      await tx.delete(pushSubscriptions).where(and(mine, notInArray(pushSubscriptions.endpoint, keep)))
    })
  },
  async deletePushSubscription(endpoint) {
    await db().delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint))
  },
}
