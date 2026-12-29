import { randomUUID } from 'node:crypto'
import { and, eq, ne, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, uploads, usageAlerts, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'

export const usageMethods: Pick<Repo, 'adminCounts' | 'storageUsed' | 'dbSizeBytes' | 'listAlerts' | 'raiseAlert' | 'clearAlert'> = {
  // Every chapter row counts, drafts included, as in mock mode.
  async adminCounts() {
    const { rows: [r] } = await db().execute<{ users: number; stories: number; chapters: number; authors: number; pending: number }>(sql`select
      (select count(*)::int from "user") as users, (select count(*)::int from stories) as stories,
      (select count(*)::int from chapters) as chapters, (select count(distinct author_id)::int from stories) as authors,
      ((select count(*) from stories where moderation = 'pending') + (select count(*) from author_applications where status = 'pending')
        + (select count(distinct comment_id) from comment_reports) + (select count(distinct review_id) from review_reports)
        + (select count(distinct chapter_id) from chapter_reports)
        + (select count(distinct story_id) from story_reports) + (select count(distinct reported_id) from user_reports)
        + (select count(*) from copyright_claims where status = 'open'))::int as pending`)
    return r
  },
  // An author is not billed for orphaned files, which are about to be deleted. The system total keeps them: they stay on R2
  // until the cron deletes the object, and the row goes with it.
  async storageUsed(ownerId) {
    const rows = await db()
      .select({ kind: uploads.kind, bytes: sql`coalesce(sum(${uploads.sizeBytes}), 0)`.mapWith(Number) })
      .from(uploads)
      .where(ownerId === undefined ? undefined : and(ne(uploads.status, 'orphaned'), eq(uploads.ownerId, ownerId)))
      .groupBy(uploads.kind)
    const of = (kind: string) => rows.find((r) => r.kind === kind)?.bytes ?? 0
    // Avatars are on no author's quota (spec 2026-12-19 B1), but they are files in the bucket like any other picture.
    return { image: of('cover') + of('page') + of('banner') + (ownerId === undefined ? of('avatar') : 0), audio: of('audio') }
  },
  async dbSizeBytes() {
    const { rows: [r] } = await db().execute<{ size: string }>(sql`select pg_database_size(current_database()) as size`)
    return Number(r.size)
  },
  async listAlerts() {
    return (await db().select({ kind: usageAlerts.kind }).from(usageAlerts)).map((r) => r.kind)
  },
  // The alert row's primary key gates the notices: an overlapping run waits on it, finds it taken, and sends nothing.
  async raiseAlert(kind, now, text, href) {
    return db().transaction(async (tx) => {
      const raised = await tx.insert(usageAlerts).values({ kind, raisedAt: new Date(now) }).onConflictDoNothing().returning({ kind: usageAlerts.kind })
      if (!raised.length) return false
      const admins = await tx.select({ id: user.id }).from(user).where(eq(user.role, 'admin'))
      if (admins.length) await tx.insert(notifications).values(admins.map((a) => ({ id: randomUUID(), userId: a.id, kind: 'system' as const, text, href, createdAt: new Date(now) })))
      return true
    })
  },
  async clearAlert(kind) {
    await db().delete(usageAlerts).where(eq(usageAlerts.kind, kind))
  },
}
