import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, gt, gte, inArray, lt, lte, ne, or, sql, type SQL } from 'drizzle-orm'
import type { SortKey } from '@truyenoi/api/types'
import { MIN_RATINGS } from '@truyenoi/api/story-query'
import { norm } from '@truyenoi/api/text'
import { db, type Db } from '@/server/db/client'
import { comments, follows, genres, stories, storyDailyViews, storyGenres } from '@/server/db/schema'
import type { Repo, StoryFilter, StoryRow, StoryViewer } from '@/server/repo'
import { conflictOn, contains, genreGone, selectStories, storyCols, toStoryRow } from './map'
import { insertNotice } from './notifications'
import { attachKeys, releaseKeys, storyKeys } from './uploads'

// Every order ends on seq so ties keep insertion order, exactly like mock mode's stable sort.
const SORTS: Record<SortKey, SQL[]> = {
  updated: [desc(stories.updatedAt), asc(stories.seq)],
  newest: [desc(stories.createdAt), asc(stories.seq)],
  views: [desc(stories.views), asc(stories.seq)],
  rating: [desc(sql`${stories.ratingCount} >= ${MIN_RATINGS}`), desc(stories.rating), desc(stories.views), asc(stories.seq)],
}

// Serializes writers that recompute a story's derived fields; held until the caller's transaction ends.
export async function lockStory(tx: Db, storyId: string): Promise<void> {
  await tx.select({ id: stories.id }).from(stories).where(eq(stories.id, storyId)).for('update')
}

// Stories with nothing published yet, or not approved, stay visible only in the author area.
const listed = and(gt(stories.chapterCount, 0), eq(stories.moderation, 'approved'))

// Same rule as mock mode's findStoryBySlug: owners, mods and admins also see a story that is not approved
// (mods review the /quan-tri queue, which links to the story page; seeing it grants no edit right).
const visibleTo = (v: StoryViewer | null | undefined): SQL | undefined => {
  if (v === undefined || v?.role === 'admin' || v?.role === 'mod') return undefined
  return v ? or(eq(stories.moderation, 'approved'), eq(stories.ownerId, v.id)) : eq(stories.moderation, 'approved')
}

function storyWhere(f: StoryFilter): SQL | undefined {
  // An input that normalizes to nothing filters nothing, as in mock mode.
  const nq = f.q ? norm(f.q) : ''
  const na = f.author ? norm(f.author) : ''
  return and(
    listed,
    nq ? or(contains(stories.titleNorm, nq), contains(stories.authorNorm, nq)) : undefined,
    f.type ? (f.type === 'audio' ? eq(stories.hasAudio, true) : eq(stories.type, f.type)) : undefined,
    f.status ? eq(stories.status, f.status) : undefined,
    // Genres are AND: one exists per slug.
    ...(f.genres ?? []).map((g) => sql`exists (select 1 from ${storyGenres} where ${storyGenres.storyId} = ${stories.id} and ${storyGenres.genreSlug} = ${g})`),
    f.minChapters === undefined ? undefined : gte(stories.chapterCount, f.minChapters),
    f.maxChapters === undefined ? undefined : lte(stories.chapterCount, f.maxChapters),
    na && f.author ? or(eq(stories.authorId, f.author), eq(stories.authorNorm, na)) : undefined,
    f.translated === undefined ? undefined : eq(stories.translated, f.translated),
    f.editorPick === undefined ? undefined : eq(stories.editorPick, f.editorPick),
    f.showAdult ? undefined : eq(stories.adult, false),
    f.tag ? sql`exists (select 1 from story_tags t where t.story_id = ${stories.id} and t.tag_slug = ${f.tag})` : undefined,
  )
}

async function findStoriesByIds(ids: string[]): Promise<StoryRow[]> {
  if (!ids.length) return []
  return (await selectStories().where(inArray(stories.id, ids)).orderBy(asc(stories.seq))).map(toStoryRow)
}

async function findStoryBy(where: SQL): Promise<StoryRow | null> {
  const [r] = await selectStories().where(where).limit(1)
  return r ? toStoryRow(r) : null
}

async function setGenres(tx: Db, storyId: string, slugs: string[]) {
  await tx.delete(storyGenres).where(eq(storyGenres.storyId, storyId))
  if (slugs.length) await tx.insert(storyGenres).values(slugs.map((genreSlug) => ({ storyId, genreSlug })))
}

type StoryMethods = Pick<Repo, 'queryStories' | 'relatedStories' | 'searchAuthors' | 'findStoryBySlug' | 'findStoryById' | 'findStoriesByIds'
  | 'listStoriesByOwner' | 'duplicatePairs' | 'insertStory' | 'updateStory' | 'deleteStory' | 'mergeStory' | 'queryModeration' | 'decideStory' | 'incrementViews' | 'deleteDailyViews' | 'listGenres'>

export const storyMethods: StoryMethods = {
  async queryStories(f, sort, p, since) {
    const where = storyWhere(f)
    const offset = (p.page - 1) * p.pageSize
    const counted = db().select({ total: count() }).from(stories).where(where)
    if (since === undefined) {
      const [rows, [{ total }]] = await Promise.all([selectStories().where(where).orderBy(...SORTS[sort]).limit(p.pageSize).offset(offset), counted])
      return { rows: rows.map(toStoryRow), total }
    }
    // Plain "stories.id" for the outer row, as in map.ts: drizzle drops the table prefix in a single-table select list.
    const periodViews = sql<number>`coalesce((select sum(d.views) from ${storyDailyViews} d where d.story_id = stories.id and d.day >= ${since}), 0)::int`
    const [rows, [{ total }]] = await Promise.all([
      db().select({ ...storyCols, periodViews }).from(stories).where(where)
        .orderBy(desc(periodViews), desc(stories.views), asc(stories.seq)).limit(p.pageSize).offset(offset),
      counted,
    ])
    return { rows: rows.map((r) => ({ ...toStoryRow(r), periodViews: r.periodViews })), total }
  },
  // Same author first, then more shared genres, then views.
  async relatedStories(storyId, limit, showAdult) {
    // Inside the subqueries "stories" is the inner table, so they read the given story's author and genres.
    const sameAuthor = sql`${stories.authorId} = (select ${stories.authorId} from ${stories} where ${stories.id} = ${storyId})`
    const overlap = sql`(select count(*) from story_genres a join story_genres b on b.genre_slug = a.genre_slug and b.story_id = ${storyId} where a.story_id = ${stories.id})`
    const rows = await selectStories()
      .where(and(listed, ne(stories.id, storyId), showAdult ? undefined : eq(stories.adult, false), or(sameAuthor, sql`${overlap} > 0`)))
      .orderBy(desc(sameAuthor), desc(overlap), desc(stories.views), asc(stories.seq))
      .limit(limit)
    return rows.map(toStoryRow)
  },
  // Mock mode keeps each author at its first matching story's position, with the latest matching story's name.
  async searchAuthors(nq, limit) {
    return db()
      .select({ id: stories.authorId, name: sql<string>`(array_agg(${stories.authorName} order by ${stories.seq} desc))[1]` })
      .from(stories)
      .where(and(listed, contains(stories.authorNorm, nq)))
      .groupBy(stories.authorId)
      .orderBy(sql`min(${stories.seq})`)
      .limit(limit)
  },
  findStoryBySlug: (slug, v) => findStoryBy(and(eq(stories.slug, slug), visibleTo(v))!),
  findStoryById: (id) => findStoryBy(eq(stories.id, id)),
  findStoriesByIds,
  async listStoriesByOwner(ownerId) {
    return (await selectStories().where(eq(stories.ownerId, ownerId)).orderBy(asc(stories.seq))).map(toStoryRow)
  },
  // A story is a duplicate when an older story has the same normalized title and type; the oldest one is the original.
  async duplicatePairs() {
    const { rows } = await db().execute<{ id: string; original_id: string }>(sql`select id, original_id from (
        select id, created_at, seq, first_value(id) over w as original_id, row_number() over w as rn
        from ${stories} window w as (partition by type, title_norm order by created_at, seq)
      ) d where rn > 1 order by created_at, seq`)
    const byId = new Map((await findStoriesByIds(rows.flatMap((r) => [r.id, r.original_id]))).map((s) => [s.id, s]))
    return rows.flatMap((r) => {
      const story = byId.get(r.id)
      const original = byId.get(r.original_id)
      return story && original ? [{ story, original }] : []
    })
  },
  async insertStory(s) {
    const id = randomUUID()
    await db().transaction(async (tx) => {
      await tx.insert(stories).values({
        id, slug: s.slug, title: s.title, titleNorm: norm(s.title), type: s.type, status: s.status, ownerId: s.ownerId,
        authorId: s.author.id, authorName: s.author.name, authorNorm: norm(s.author.name), translated: s.translated,
        summary: s.summary, description: s.description, coverKey: s.coverKey, moderation: s.moderation, adult: s.adult ?? false, createdAt: new Date(s.now), updatedAt: new Date(s.now),
      })
      await setGenres(tx, id, s.genres)
      await attachKeys(tx, [s.coverKey])
    }).catch(conflictOn('stories_slug_unique', 'Tên truyện vừa trùng với một truyện khác, vui lòng thử lại')).catch(genreGone)
    return id
  },
  async updateStory(id, { genres: slugs, title, ...patch }) {
    await db().transaction(async (tx) => {
      const [old] = patch.coverKey === undefined && patch.bannerKey === undefined ? [] : await tx.select({ coverKey: stories.coverKey, bannerKey: stories.bannerKey }).from(stories).where(eq(stories.id, id))
      const set = { ...patch, ...(title !== undefined && { title, titleNorm: norm(title) }) }
      // Undefined fields are skipped by drizzle; an all-undefined patch must not issue an empty UPDATE.
      if (Object.values(set).some((v) => v !== undefined)) await tx.update(stories).set(set).where(eq(stories.id, id))
      if (slugs) await setGenres(tx, id, slugs)
      if (old && patch.coverKey !== undefined && old.coverKey !== patch.coverKey) {
        await attachKeys(tx, [patch.coverKey])
        await releaseKeys(tx, [old.coverKey])
      }
      if (old && patch.bannerKey !== undefined && old.bannerKey !== patch.bannerKey) {
        await attachKeys(tx, [patch.bannerKey])
        await releaseKeys(tx, [old.bannerKey])
      }
    }).catch(genreGone)
  },
  // Chapters, genres, comments (with likes and reports), follows and progress go with it by FK cascade; its files are released.
  async deleteStory(id) {
    await db().transaction(async (tx) => {
      const keys = await storyKeys(tx, id)
      await tx.delete(stories).where(eq(stories.id, id))
      await releaseKeys(tx, keys)
    })
  },
  async mergeStory(id, intoId) {
    await db().transaction(async (tx) => {
      // The follower recount below must see follows committed by concurrent writers, so wait for them first.
      await lockStory(tx, intoId)
      await tx.execute(sql`insert into ${follows} (user_id, story_id, created_at)
        select user_id, ${intoId}, created_at from ${follows} where story_id = ${id} on conflict do nothing`)
      await tx.update(stories)
        .set({ followers: sql`(select count(*) from ${follows} where story_id = ${intoId})` })
        .where(eq(stories.id, intoId))
      // A comment on a chapter the target does not have becomes a whole-story comment.
      const moved = await tx.update(comments)
        .set({ storyId: intoId, chapterN: sql`case when ${comments.chapterN} > (select chapter_count from ${stories} where id = ${intoId}) then null else ${comments.chapterN} end` })
        .where(eq(comments.storyId, id))
        .returning({ id: comments.id })
      await tx.update(stories).set({ commentCount: sql`${stories.commentCount} + ${moved.length}` }).where(eq(stories.id, intoId))
      await tx.execute(sql`insert into ${storyDailyViews} (story_id, day, views)
        select ${intoId}, day, views from ${storyDailyViews} where story_id = ${id}
        on conflict (story_id, day) do update set views = ${storyDailyViews}.views + excluded.views`)
      // Progress, chapters and the source's follows go with the source row by FK cascade; its files are released.
      const keys = await storyKeys(tx, id)
      await tx.delete(stories).where(eq(stories.id, id))
      await releaseKeys(tx, keys)
    })
  },
  async queryModeration(o) {
    const where = eq(stories.moderation, o.moderation)
    const [rows, [{ total }]] = await Promise.all([
      selectStories().where(where).orderBy(asc(stories.createdAt), asc(stories.seq)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(stories).where(where),
    ])
    return { rows: rows.map(toStoryRow), total }
  },
  // The pending check is in the UPDATE itself, so of two admins deciding at once only one changes the row and notifies.
  async decideStory(id, d) {
    return db().transaction(async (tx) => {
      const rows = await tx.update(stories).set({ moderation: d.moderation, moderationNote: d.note })
        .where(and(eq(stories.id, id), eq(stories.moderation, 'pending'))).returning({ id: stories.id })
      if (!rows.length) return false
      if (d.notice) await insertNotice(tx, d.notice)
      return true
    })
  },
  // One statement: both counters move together, and a missing story inserts nothing instead of failing the foreign key.
  async incrementViews(storyId, day) {
    await db().execute(sql`with s as (update ${stories} set views = views + 1 where id = ${storyId} returning id)
      insert into ${storyDailyViews} (story_id, day, views) select id, ${day}, 1 from s
      on conflict (story_id, day) do update set views = ${storyDailyViews}.views + 1`)
  },
  async deleteDailyViews(before) {
    await db().delete(storyDailyViews).where(lt(storyDailyViews.day, before))
  },
  async listGenres() {
    return db().select({ slug: genres.slug, name: genres.name }).from(genres).orderBy(asc(genres.position))
  },
}
