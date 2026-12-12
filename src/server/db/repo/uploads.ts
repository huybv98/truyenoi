import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, type Db } from '@/server/db/client'
import { uploads } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { iso } from './map'

// Plain SQL naming the outer table: drizzle may drop the table prefix from uploads.key, which inside these subqueries would bind to the inner table.
const unreferenced = sql`not exists (select 1 from stories s where s.cover_key = uploads.key or s.banner_key = uploads.key)
  and not exists (select 1 from chapter_pages p where p.key = uploads.key)
  and not exists (select 1 from chapter_audio a where a.key = uploads.key)`

const present = (keys: (string | null | undefined)[]) => [...new Set(keys.filter((k): k is string => !!k))]

// Called inside the transaction of the write that now references these keys.
export async function attachKeys(tx: Db, keys: (string | null | undefined)[]): Promise<void> {
  const ks = present(keys)
  if (ks.length) await tx.update(uploads).set({ status: 'attached' }).where(inArray(uploads.key, ks))
}

// Called inside the transaction of the write that dropped these keys, after it: a key still used anywhere else stays attached.
export async function releaseKeys(tx: Db, keys: (string | null | undefined)[]): Promise<void> {
  const ks = present(keys)
  if (ks.length) await tx.update(uploads).set({ status: 'orphaned' }).where(and(inArray(uploads.key, ks), unreferenced))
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

const bytesByKind = async (status: 'attached' | 'pending', ownerId: string | undefined) => {
  const rows = await db()
    .select({ kind: uploads.kind, bytes: sql`coalesce(sum(${uploads.sizeBytes}), 0)`.mapWith(Number) })
    .from(uploads)
    .where(and(eq(uploads.status, status), ownerId === undefined ? undefined : eq(uploads.ownerId, ownerId)))
    .groupBy(uploads.kind)
  const of = (kind: string) => rows.find((r) => r.kind === kind)?.bytes ?? 0
  return { image: of('cover') + of('page'), audio: of('audio') }
}

type UploadMethods = Pick<Repo, 'storageUsed' | 'insertUpload' | 'findUploads' | 'pendingBytes' | 'confirmUploadSize' | 'markUploads' | 'listCleanup' | 'deleteUploads'>

export const uploadMethods: UploadMethods = {
  // Only attached files are used space: pending ones are counted separately at presign, orphaned ones are about to be deleted.
  storageUsed: (ownerId) => bytesByKind('attached', ownerId),
  pendingBytes: (ownerId) => bytesByKind('pending', ownerId),
  async insertUpload(u) {
    await db().insert(uploads).values({ ...u, status: 'pending', createdAt: new Date(u.createdAt) })
  },
  async findUploads(keys) {
    if (!keys.length) return []
    return (await db().select().from(uploads).where(inArray(uploads.key, keys))).map((u) => ({ ...u, createdAt: iso(u.createdAt) }))
  },
  async confirmUploadSize(key, sizeBytes) {
    await db().update(uploads).set({ sizeBytes }).where(eq(uploads.key, key))
  },
  async markUploads(keys, status) {
    if (keys.length) await db().update(uploads).set({ status }).where(inArray(uploads.key, keys))
  },
  // References are re-checked here, so a key re-attached after being marked is never deleted.
  // shortcut: a stale pending key attached between this query and the cron's delete loses its file (a save over 24h after presign, during the run); lock rows if that shows up.
  async listCleanup(now) {
    const rows = await db().select({ key: uploads.key }).from(uploads).where(and(
      sql`(${uploads.status} = 'orphaned' or (${uploads.status} = 'pending' and ${uploads.createdAt} < ${now}::timestamptz - interval '24 hours'))`,
      unreferenced,
    ))
    return rows.map((r) => r.key)
  },
  async deleteUploads(keys) {
    if (keys.length) await db().delete(uploads).where(inArray(uploads.key, keys))
  },
}
