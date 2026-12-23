import { and, eq, sql } from 'drizzle-orm'
import { AppError } from '@truyenoi/api/errors'
import { NOT_UPLOADED } from '@/lib/upload'
import { db, type Db } from '@/server/db/client'
import { uploads } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

// Plain SQL naming the outer table: drizzle may drop the table prefix from uploads.key, which inside these subqueries would bind to the inner table.
const unreferenced = sql`not exists (select 1 from stories s where s.cover_key = uploads.key or s.banner_key = uploads.key)
  and not exists (select 1 from chapter_pages p where p.key = uploads.key)
  and not exists (select 1 from chapter_audio a where a.key = uploads.key)
  and not exists (select 1 from "user" u where u.avatar_key = uploads.key)`

// Orphaned, or pending for over 24 hours, and referenced by nothing.
const cleanable = (now: string) => and(
  sql`(${uploads.status} = 'orphaned' or (${uploads.status} = 'pending' and ${uploads.createdAt} < ${now}::timestamptz - interval '24 hours'))`,
  unreferenced,
)

const CLEANUP_BATCH = 1000

// One array parameter instead of one bind parameter per key: a story's key list can pass Postgres' 65535-parameter limit.
const keyIn = (keys: string[]) => sql`${uploads.key} = any(${sql.param(keys)}::text[])`

const present = (keys: (string | null | undefined)[]) => [...new Set(keys.filter((k): k is string => !!k))]

// Called inside the transaction of the write that now references these keys.
export async function attachKeys(tx: Db, keys: (string | null | undefined)[]): Promise<void> {
  const ks = present(keys)
  if (!ks.length) return
  const done = await tx.update(uploads).set({ status: 'attached' }).where(keyIn(ks)).returning({ key: uploads.key })
  // A missing row means cleanup deleted the file meanwhile; failing rolls the whole write back instead of pointing at nothing.
  // For the author that is the same as a key never uploaded. The field is not known here, so the error carries none.
  if (done.length !== ks.length) throw new AppError('VALIDATION_ERROR', 400, NOT_UPLOADED)
}

// Called inside the transaction of the write that dropped these keys, after it: a key still used anywhere else stays attached.
export async function releaseKeys(tx: Db, keys: (string | null | undefined)[]): Promise<void> {
  const ks = present(keys)
  if (ks.length) await tx.update(uploads).set({ status: 'orphaned' }).where(and(keyIn(ks), unreferenced))
}

// Every file a story points at: cover, banner, its chapters' pages and audio.
export async function storyKeys(tx: Db, storyId: string): Promise<string[]> {
  const { rows } = await tx.execute<{ key: string | null }>(sql`
    select cover_key as key from stories where id = ${storyId}
    union select banner_key from stories where id = ${storyId}
    union select p.key from chapter_pages p join chapters c on c.id = p.chapter_id where c.story_id = ${storyId}
    union select a.key from chapter_audio a join chapters c on c.id = a.chapter_id where c.story_id = ${storyId}`)
  return present(rows.map((r) => r.key))
}

type UploadMethods = Pick<Repo, 'insertUpload' | 'findUploads' | 'confirmUploadSize' | 'markUploads' | 'listCleanup' | 'deleteUploads' | 'insertOrphans'>

export const uploadMethods: UploadMethods = {
  async insertUpload(u) {
    await db().insert(uploads).values({ ...u, status: 'pending', createdAt: new Date(u.createdAt) })
  },
  async findUploads(keys) {
    if (!keys.length) return []
    return (await db().select().from(uploads).where(keyIn(keys))).map((u) => ({ ...u, createdAt: iso(u.createdAt) }))
  },
  async confirmUploadSize(key, sizeBytes) {
    await db().update(uploads).set({ sizeBytes }).where(eq(uploads.key, key))
  },
  async markUploads(keys, status) {
    if (keys.length) await db().update(uploads).set({ status }).where(keyIn(keys))
  },
  // References are re-checked here, so a key re-attached after being marked is never listed.
  // Bounded batches keep each storage DeleteObjects call and transaction small; the cron repeats until a batch comes back short.
  async listCleanup(now) {
    return (await db().select({ key: uploads.key }).from(uploads).where(cleanable(now)).limit(CLEANUP_BATCH)).map((r) => r.key)
  },
  // The same check again inside the delete, so a key attached since it was listed keeps its row; a concurrent attach either
  // commits first (the row no longer qualifies) or finds the row gone and rolls back (attachKeys).
  async deleteUploads(keys, now) {
    if (!keys.length) return []
    return (await db().delete(uploads).where(and(keyIn(keys), cleanable(now))).returning()).map((u) => ({ ...u, createdAt: iso(u.createdAt) }))
  },
  // No owner: orphaned files bill no one, and an owner deleted meanwhile cannot fail the insert. A row that is back already wins.
  async insertOrphans(rows) {
    if (!rows.length) return
    await db().insert(uploads)
      .values(rows.map((r) => ({ key: r.key, ownerId: null, kind: r.kind, sizeBytes: r.sizeBytes, status: 'orphaned' as const, createdAt: new Date(r.createdAt) })))
      .onConflictDoNothing()
  },
}
