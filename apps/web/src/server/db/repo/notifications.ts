import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, lt, sql } from 'drizzle-orm'
import { db, type Db } from '@/server/db/client'
import { comments, follows, notifications, stories, userBlocks } from '@/server/db/schema'
import type { NewNotice, Repo } from '@/server/repo'
import { escapeLike, iso } from './map'

// Both run inside the caller's write transaction, so a rolled-back write sends nothing.
// gen_random_uuid() rather than randomUUID(): one INSERT … SELECT gives every recipient a row without a round trip each.

// Every follower except the owner, who published the chapter themselves. A story that is not approved has no public
// page to open, so it sends nothing, and approval later does not send the missed chapters either (spec).
export async function notifyNewChapter(tx: Db, storyId: string, n: number, at: Date): Promise<void> {
  const [s] = await tx.select({ title: stories.title, slug: stories.slug, ownerId: stories.ownerId, moderation: stories.moderation }).from(stories).where(eq(stories.id, storyId))
  if (s.moderation !== 'approved') return
  await tx.execute(sql`insert into ${notifications} (id, user_id, kind, text, href, created_at)
    select gen_random_uuid()::text, user_id, 'new_chapter', ${`${s.title} vừa có chương ${n}.`}, ${`/truyen/${s.slug}/chuong/${n}`}, ${at}::timestamptz
    from ${follows} where story_id = ${storyId} and user_id is distinct from ${s.ownerId}`)
}

// The parent comment's author, unless they are replying to themselves or have blocked the replier.
export async function notifyReply(tx: Db, parentId: string, replier: { id: string; name: string }, story: { title: string; slug: string }, at: Date): Promise<void> {
  await tx.execute(sql`insert into ${notifications} (id, user_id, kind, text, href, created_at)
    select gen_random_uuid()::text, user_id, 'reply', ${`${replier.name} đã trả lời bình luận của bạn ở ${story.title}.`}, ${`/truyen/${story.slug}/binh-luan`}, ${at}::timestamptz
    from ${comments} where id = ${parentId} and user_id <> ${replier.id}
      and not exists (select 1 from ${userBlocks} b where b.user_id = ${comments.userId} and b.blocked_id = ${replier.id})`)
}

export async function insertNotice(tx: Db, n: NewNotice): Promise<void> {
  await tx.insert(notifications).values({ id: randomUUID(), userId: n.userId, kind: 'system', text: n.text, href: n.href, createdAt: new Date(n.now) })
}

type NotificationMethods = Pick<Repo, 'listNotificationPage' | 'countUnreadNotifications' | 'markNotificationRead' | 'markAllNotificationsRead'
  | 'markChapterNotificationsRead' | 'deleteNotifications'>

const unreadOf = (userId: string) => and(eq(notifications.userId, userId), eq(notifications.read, false))

export const notificationMethods: NotificationMethods = {
  async listNotificationPage(userId, p) {
    const where = eq(notifications.userId, userId)
    const [rows, [{ total }]] = await Promise.all([
      db().select({ id: notifications.id, kind: notifications.kind, text: notifications.text, href: notifications.href, read: notifications.read, createdAt: notifications.createdAt })
        .from(notifications).where(where).orderBy(desc(notifications.createdAt), asc(notifications.id))
        .limit(p.pageSize).offset((p.page - 1) * p.pageSize),
      db().select({ total: count() }).from(notifications).where(where),
    ])
    return { rows: rows.map((r) => ({ ...r, createdAt: iso(r.createdAt) })), total }
  },
  async countUnreadNotifications(userId) {
    const [{ total }] = await db().select({ total: count() }).from(notifications).where(unreadOf(userId))
    return total
  },
  async markNotificationRead(userId, id) {
    const rows = await db().update(notifications).set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId))).returning({ id: notifications.id })
    return rows.length > 0
  },
  async markAllNotificationsRead(userId) {
    await db().update(notifications).set({ read: true }).where(unreadOf(userId))
  },
  // The chapter number is the 5th '/'-separated part of the href notifyNewChapter writes: /truyen/{slug}/chuong/{n}.
  // The cast is guarded inside CASE because Postgres may evaluate it before the LIKE; a bad cast would fail saveProgress.
  async markChapterNotificationsRead(userId, slug, upToN) {
    await db().update(notifications).set({ read: true }).where(and(unreadOf(userId), eq(notifications.kind, 'new_chapter'),
      sql`${notifications.href} like ${`/truyen/${escapeLike(slug)}/chuong/%`} escape '\\'`,
      sql`case when split_part(${notifications.href}, '/', 5) ~ '^[0-9]{1,9}$' then split_part(${notifications.href}, '/', 5)::int end <= ${upToN}`))
  },
  async deleteNotifications(before) {
    await db().delete(notifications).where(lt(notifications.createdAt, new Date(before)))
  },
}
