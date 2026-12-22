import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { db, type Db } from '@/server/db/client'
import { notifications, pushSubscriptions, stories, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

type PushMethods = Pick<Repo, 'getNotifySettings' | 'saveNotifySettings' | 'savePushSubscription' | 'deletePushSubscription' | 'claimPushes'>

const MAX_DEVICES = 10

const slugOf = (href: string): string | null => /^\/truyen\/([^/?#]+)/.exec(href)?.[1] ?? null

// Adds the story each notice opens and whether its title may be shown outside the site.
export async function withStory<T extends { href: string }>(tx: Db, rows: T[]): Promise<(T & { storyId: string | null; storyVisible: boolean })[]> {
  const slugs = [...new Set(rows.map((r) => slugOf(r.href)).filter((s) => s !== null))]
  const found = slugs.length ? await tx.select({ id: stories.id, slug: stories.slug, adult: stories.adult }).from(stories).where(inArray(stories.slug, slugs)) : []
  const bySlug = new Map(found.map((s) => [s.slug, s]))
  return rows.map((r) => {
    const s = bySlug.get(slugOf(r.href) ?? '')
    return { ...r, storyId: s?.id ?? null, storyVisible: s !== undefined && !s.adult }
  })
}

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
  // Both statements pick rows with skip locked, so two runs neither share a row nor wait for (or deadlock) each other.
  async claimPushes(limit, since) {
    return db().transaction(async (tx) => {
      await tx.execute(sql`update ${notifications} set pushed = true where id in (
        select n.id from ${notifications} n join ${user} u on u.id = n.user_id
        where not n.pushed and (n.read or n.created_at < ${since}::timestamptz or n.kind = any(u.muted_kinds)
          or not exists (select 1 from ${pushSubscriptions} p where p.user_id = n.user_id))
        for update of n skip locked)`)
      const waiting = tx.select({ id: notifications.id }).from(notifications).where(eq(notifications.pushed, false))
        .orderBy(asc(notifications.createdAt), asc(notifications.id)).limit(limit).for('update', { skipLocked: true })
      const picked = (await waiting).map((r) => r.id)
      if (!picked.length) return []
      const rows = await tx.update(notifications).set({ pushed: true }).where(inArray(notifications.id, picked))
        .returning({ id: notifications.id, userId: notifications.userId, kind: notifications.kind, text: notifications.text, href: notifications.href })
      const devices = await tx.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, [...new Set(rows.map((r) => r.userId))]))
      return (await withStory(tx, rows)).map(({ userId, ...r }) => ({
        ...r, targets: devices.filter((d) => d.userId === userId).map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })),
      }))
    })
  },
}
