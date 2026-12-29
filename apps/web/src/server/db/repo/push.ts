import { and, asc, desc, eq, inArray, lt, lte, notExists, notInArray, sql } from 'drizzle-orm'
import { db, type Db } from '@/server/db/client'
import { notifications, pushDevices, pushSubscriptions, pushTickets, session, stories, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

type PushMethods = Pick<Repo, 'getNotifySettings' | 'saveNotifySettings' | 'savePushSubscription' | 'deletePushSubscription' | 'savePushDevice' | 'deletePushDevice' | 'saveTickets' | 'takeTickets' | 'deleteTickets' | 'deleteSessions' | 'claimPushes'>

const MAX_DEVICES = 10 // browsers and phones each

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
  async savePushDevice({ token, now, ...rest }) {
    const row = { ...rest, createdAt: new Date(now) }
    await db().transaction(async (tx) => {
      await tx.insert(pushDevices).values({ token, ...row }).onConflictDoUpdate({ target: pushDevices.token, set: row })
      const mine = eq(pushDevices.userId, rest.userId)
      const keep = tx.select({ token: pushDevices.token }).from(pushDevices).where(mine).orderBy(desc(pushDevices.createdAt)).limit(MAX_DEVICES)
      await tx.delete(pushDevices).where(and(mine, notInArray(pushDevices.token, keep)))
    })
  },
  async deletePushDevice(token, sentAt) {
    await db().delete(pushDevices).where(and(eq(pushDevices.token, token), sentAt === undefined ? undefined : lte(pushDevices.createdAt, new Date(sentAt))))
  },
  async saveTickets(rows, sentAt) {
    if (!rows.length) return
    await db().insert(pushTickets).values(rows.map((r) => ({ ...r, createdAt: new Date(sentAt) }))).onConflictDoNothing()
  },
  async takeTickets(before, limit) {
    const oldest = db().select({ id: pushTickets.id }).from(pushTickets).where(lte(pushTickets.createdAt, new Date(before)))
      .orderBy(asc(pushTickets.createdAt)).limit(limit).for('update', { skipLocked: true })
    // array(): the list is made once. Under a plain `in` Postgres may run it again for each row and pass the limit.
    const taken = await db().delete(pushTickets).where(sql`${pushTickets.id} = any(array${oldest})`).returning()
    return taken.map(({ createdAt, ...t }) => ({ ...t, sentAt: iso(createdAt) }))
  },
  async deleteTickets(before) {
    await db().delete(pushTickets).where(lt(pushTickets.createdAt, new Date(before)))
  },
  // No index on expires_at: this one read a day of a table that it keeps small is cheaper than an index every login and renewal writes to.
  async deleteSessions(before) {
    await db().delete(session).where(lt(session.expiresAt, new Date(before)))
  },
  // Both statements pick rows with skip locked, so two runs neither share a row nor wait for (or deadlock) each other.
  async claimPushes(limit, since) {
    return db().transaction(async (tx) => {
      await tx.execute(sql`update ${notifications} set pushed = true where id in (
        select n.id from ${notifications} n join ${user} u on u.id = n.user_id
        where not n.pushed and (n.read or n.created_at < ${since}::timestamptz or n.kind = any(u.muted_kinds)
          or not exists (select 1 from ${pushSubscriptions} p where p.user_id = n.user_id)
            and not exists (select 1 from ${pushDevices} d where d.user_id = n.user_id))
        for update of n skip locked)`)
      // Muted again here: a notice written since the statement above has not been checked. The next run marks it.
      const muted = tx.select({ one: sql`1` }).from(user).where(and(eq(user.id, notifications.userId), sql`${notifications.kind} = any(${user.mutedKinds})`))
      const waiting = tx.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.pushed, false), notExists(muted)))
        .orderBy(asc(notifications.createdAt), asc(notifications.id)).limit(limit).for('update', { skipLocked: true })
      const picked = (await waiting).map((r) => r.id)
      if (!picked.length) return []
      const rows = await tx.update(notifications).set({ pushed: true }).where(inArray(notifications.id, picked))
        .returning({ id: notifications.id, userId: notifications.userId, kind: notifications.kind, text: notifications.text, href: notifications.href })
      const people = [...new Set(rows.map((r) => r.userId))]
      const browsers = await tx.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, people))
      const phones = await tx.select().from(pushDevices).where(inArray(pushDevices.userId, people))
      return (await withStory(tx, rows)).map(({ userId, ...r }) => ({
        ...r, targets: browsers.filter((d) => d.userId === userId).map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })),
        devices: phones.filter((d) => d.userId === userId).map(({ token, platform }) => ({ token, platform })),
      }))
    })
  },
}
