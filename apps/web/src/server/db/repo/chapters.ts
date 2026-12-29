import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, gt, inArray, isNotNull, lte, notExists, sql, type SQL } from 'drizzle-orm'
import { norm } from '@truyenoi/api/text'
import { db, type Db } from '@/server/db/client'
import { chapterAudio, chapterPages, chapters, notifications, readingProgress, stories, user } from '@/server/db/schema'
import { mediaUrl } from '@/server/media-url'
import type { ChapterBody, ChapterRow, PageRef, Repo } from '@/server/repo'
import { conflictOn, contains, selectChapterDetails, selectChapters, toChapterRow } from './map'
import { notifyNewChapter } from './notifications'
import { lockStory } from './stories'
import { attachKeys, releaseKeys } from './uploads'

const nTaken = conflictOn('chapters_storyId_n_unique', 'Số chương đã tồn tại')
const published = (storyId: string) => and(eq(chapters.storyId, storyId), eq(chapters.status, 'published'))
const hasAudio = sql`exists (select 1 from ${chapterAudio} where ${chapterAudio.chapterId} = ${chapters.id})`
// Highest published n, not the count: chapter numbers may have gaps, and progress/comments validate against this.
const maxPublishedN = (storyId: string) =>
  sql`(select coalesce(max(${chapters.n}), 0) from ${chapters} where ${chapters.storyId} = ${storyId} and ${chapters.status} = 'published')`

// Called by repo methods directly (not through the repo object), so a spy on findChapterById counts only service calls.
async function findDetail(where: SQL | undefined): Promise<ChapterRow | null> {
  const [r] = await selectChapterDetails().where(where).limit(1)
  return r ? toChapterRow(r) : null
}
const mustFind = async (id: string): Promise<ChapterRow> => {
  const row = await findDetail(eq(chapters.id, id))
  // Services check that a row exists before writing it, so a miss here is a bug.
  if (!row) throw new Error(`pg repo: no chapter ${id}`)
  return row
}

// Replaces the page list; the new keys are attached, and the dropped ones released when nothing else uses them.
async function setPages(tx: Db, chapterId: string, pages: PageRef[]) {
  const old = await tx.delete(chapterPages).where(eq(chapterPages.chapterId, chapterId)).returning({ key: chapterPages.key })
  if (pages.length) await tx.insert(chapterPages).values(pages.map((p, position) => ({ chapterId, position, ...p })))
  await attachKeys(tx, pages.map((p) => p.key))
  await releaseKeys(tx, old.map((p) => p.key))
}

// Story fields derived from its chapters; called inside the same transaction as the chapter write.
async function refreshStory(tx: Db, storyId: string, set: { chapterCount?: SQL; updatedAt?: Date | SQL }) {
  // Lock first: under READ COMMITTED a concurrent writer's UPDATE would otherwise recount from a snapshot that misses this one's chapter.
  await lockStory(tx, storyId)
  await tx.update(stories).set({
    ...set,
    hasAudio: sql`exists (select 1 from ${chapters} join ${chapterAudio} on ${chapterAudio.chapterId} = ${chapters.id}
      where ${chapters.storyId} = ${storyId} and ${chapters.status} = 'published')`,
  }).where(eq(stories.id, storyId))
}

type ChapterMethods = Pick<Repo, 'listChapterPage' | 'listAuthorChapterPage' | 'latestChapters' | 'chapterNeighbours' | 'findChapter' | 'findChapterById'
  | 'insertChapter' | 'updateChapter' | 'publishChapter' | 'scheduleChapter' | 'publishDueChapters' | 'setChapterAudio' | 'deleteChapter' | 'getChapterBody'>

export const chapterMethods: ChapterMethods = {
  async listChapterPage(storyId, o) {
    const q = o.q
    // Digits-only query matches the chapter number prefix, anything else matches the title.
    const where = and(published(storyId), !q ? undefined : /^\d+$/.test(q) ? sql`${chapters.n}::text like ${`${q}%`}` : contains(chapters.titleNorm, norm(q)))
    const [rows, [{ total }]] = await Promise.all([
      selectChapters().where(where).orderBy(o.sort === 'desc' ? desc(chapters.n) : asc(chapters.n)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(chapters).where(where),
    ])
    return { rows: rows.map(toChapterRow), total }
  },
  async listAuthorChapterPage(storyId, o) {
    const where = and(eq(chapters.storyId, storyId), o.status ? eq(chapters.status, o.status) : undefined)
    const [rows, [{ total }]] = await Promise.all([
      selectChapters().where(where).orderBy(sql`${chapters.status} <> 'published' desc`, desc(chapters.n)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(chapters).where(where),
    ])
    return { rows: rows.map(toChapterRow), total }
  },
  async latestChapters(storyId, limit) {
    return (await selectChapters().where(published(storyId)).orderBy(desc(chapters.n)).limit(limit)).map(toChapterRow)
  },
  async chapterNeighbours(storyId, n, audioOnly) {
    const [r] = await db()
      .select({
        prevN: sql<number | null>`max(${chapters.n}) filter (where ${chapters.n} < ${n})`,
        nextN: sql<number | null>`min(${chapters.n}) filter (where ${chapters.n} > ${n})`,
      })
      .from(chapters)
      .where(and(published(storyId), audioOnly ? hasAudio : undefined))
    return r
  },
  findChapter: (storyId, n) => findDetail(and(eq(chapters.storyId, storyId), eq(chapters.n, n))),
  findChapterById: (id) => findDetail(eq(chapters.id, id)),
  async insertChapter(c) {
    const id = randomUUID()
    await db().transaction(async (tx) => {
      await tx.insert(chapters).values({
        id, storyId: c.storyId, n: c.n, title: c.title, titleNorm: norm(c.title), status: 'draft', paragraphs: c.paragraphs ?? null, updatedAt: new Date(c.now),
      })
      if (c.pages) await setPages(tx, id, c.pages)
    }).catch(nTaken)
    return mustFind(id)
  },
  // Audio is keyed by chapter id, so it moves with a renumbered chapter.
  async updateChapter(id, { now, n, title, paragraphs, pages }) {
    await db().transaction(async (tx) => {
      const [c] = await tx.update(chapters)
        .set({ n, paragraphs, updatedAt: new Date(now), ...(title !== undefined && { title, titleNorm: norm(title) }) })
        .where(eq(chapters.id, id))
        .returning({ storyId: chapters.storyId, status: chapters.status })
      if (pages) await setPages(tx, id, pages)
      // Renumbering a published chapter can move the story's highest published n.
      if (n !== undefined && c.status === 'published') await refreshStory(tx, c.storyId, { chapterCount: maxPublishedN(c.storyId) })
    }).catch(nTaken)
    return mustFind(id)
  },
  async publishChapter(id, now) {
    await db().transaction(async (tx) => {
      const at = new Date(now)
      // Row lock: of two concurrent publishes only the first sees a draft, so followers are notified once.
      const [prev] = await tx.select({ status: chapters.status }).from(chapters).where(eq(chapters.id, id)).for('update')
      const [c] = await tx.update(chapters).set({ status: 'published', publishedAt: at, updatedAt: at, scheduledAt: null }).where(eq(chapters.id, id)).returning({ storyId: chapters.storyId, n: chapters.n })
      await refreshStory(tx, c.storyId, { updatedAt: at, chapterCount: maxPublishedN(c.storyId) })
      // A scheduled chapter published early notifies like a draft.
      if (prev.status !== 'published') await notifyNewChapter(tx, c.storyId, c.n, at)
    })
    return mustFind(id)
  },
  async scheduleChapter(id, at, now) {
    await db().update(chapters)
      .set({ status: at ? 'scheduled' : 'draft', scheduledAt: at ? new Date(at) : null, updatedAt: new Date(now) })
      .where(and(eq(chapters.id, id), inArray(chapters.status, ['draft', 'scheduled'])))
    return mustFind(id)
  },
  async publishDueChapters(now) {
    return db().transaction(async (tx) => {
      // skip locked: a concurrent call skips the rows this one holds, and once they commit as published they no longer match,
      // so each chapter is published and announced once. Ordered by story so story locks are taken in one order (no deadlock).
      // The ban is a subquery, not a join, so only chapter rows are locked.
      const ownerBanned = tx.select({ id: user.id }).from(stories).innerJoin(user, eq(user.id, stories.ownerId))
        .where(and(eq(stories.id, chapters.storyId), isNotNull(user.bannedAt)))
      const due = await tx.select({ id: chapters.id, storyId: chapters.storyId, n: chapters.n, at: chapters.scheduledAt }).from(chapters)
        .where(and(eq(chapters.status, 'scheduled'), lte(chapters.scheduledAt, new Date(now)), notExists(ownerBanned)))
        .orderBy(asc(chapters.storyId), asc(chapters.scheduledAt)).for('update', { skipLocked: true })
      const latest = new Map<string, Date>()
      for (const c of due) {
        const at = c.at!
        await tx.update(chapters).set({ status: 'published', publishedAt: at, updatedAt: at, scheduledAt: null }).where(eq(chapters.id, c.id))
        await notifyNewChapter(tx, c.storyId, c.n, at)
        latest.set(c.storyId, at)
      }
      for (const [storyId, at] of latest) {
        await refreshStory(tx, storyId, { chapterCount: maxPublishedN(storyId), updatedAt: sql`greatest(${stories.updatedAt}, ${at}::timestamptz)` })
      }
      return due.length
    })
  },
  async setChapterAudio(id, audio, now) {
    await db().transaction(async (tx) => {
      const [old] = await tx.select({ key: chapterAudio.key }).from(chapterAudio).where(eq(chapterAudio.chapterId, id))
      if (audio) {
        await tx.insert(chapterAudio).values({ chapterId: id, ...audio })
          .onConflictDoUpdate({ target: chapterAudio.chapterId, set: { key: audio.key, durationSec: audio.durationSec, sizeBytes: audio.sizeBytes, narrator: audio.narrator } })
      } else {
        await tx.delete(chapterAudio).where(eq(chapterAudio.chapterId, id))
      }
      await attachKeys(tx, [audio?.key])
      await releaseKeys(tx, [old?.key])
      const [c] = await tx.update(chapters).set({ updatedAt: new Date(now) }).where(eq(chapters.id, id)).returning({ storyId: chapters.storyId })
      await refreshStory(tx, c.storyId, {})
    })
    return mustFind(id)
  },
  // Chapter row first, then the story, the order publishChapter and publishDueChapters take them in, so they cannot deadlock.
  async deleteChapter(id) {
    await db().transaction(async (tx) => {
      const [c] = await tx.select({ storyId: chapters.storyId, n: chapters.n }).from(chapters).where(eq(chapters.id, id)).for('update')
      if (!c) return
      const pages = await tx.select({ key: chapterPages.key }).from(chapterPages).where(eq(chapterPages.chapterId, id))
      const audio = await tx.select({ key: chapterAudio.key }).from(chapterAudio).where(eq(chapterAudio.chapterId, id))
      await tx.delete(chapters).where(eq(chapters.id, id))
      await refreshStory(tx, c.storyId, { chapterCount: maxPublishedN(c.storyId) })
      // Progress past the new last chapter would make "Đọc tiếp"/"Nghe tiếp" a 404 that saving never fixes (saves cannot go
      // backwards): move it to the last chapter left, or null when none is, and drop the place inside the deleted chapter.
      const top = sql`nullif(${maxPublishedN(c.storyId)}, 0)`
      const ofStory = eq(readingProgress.storyId, c.storyId)
      await tx.update(readingProgress).set({ readN: top, readOffset: null, readPage: null }).where(and(ofStory, gt(readingProgress.readN, maxPublishedN(c.storyId))))
      await tx.update(readingProgress).set({ listenN: top, listenPositionSec: null }).where(and(ofStory, gt(readingProgress.listenN, maxPublishedN(c.storyId))))
      const [s] = await tx.select({ slug: stories.slug }).from(stories).where(eq(stories.id, c.storyId))
      await tx.delete(notifications).where(and(eq(notifications.kind, 'new_chapter'), eq(notifications.href, `/truyen/${s.slug}/chuong/${c.n}`)))
      await releaseKeys(tx, [...pages, ...audio].map((r) => r.key))
    })
  },
  async getChapterBody(story, ch): Promise<ChapterBody> {
    // List rows carry no body; detail rows from findChapter* do.
    const full = ch.paragraphs || ch.pages ? ch : await findDetail(eq(chapters.id, ch.id))
    if (story.type === 'text') return { paragraphs: full?.paragraphs ?? [] }
    return { pages: (full?.pages ?? []).map((p) => ({ url: mediaUrl(p.key), width: p.width, height: p.height })) }
  },
}
