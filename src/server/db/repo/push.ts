import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

type PushMethods = Pick<Repo, 'getNotifySettings' | 'saveNotifySettings'>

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
}
