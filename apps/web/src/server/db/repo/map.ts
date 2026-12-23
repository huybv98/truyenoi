import { DrizzleQueryError, eq, sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { DatabaseError } from 'pg'
import type { Genre } from '@truyenoi/api/types'
import { AppError } from '@truyenoi/api/errors'
import { db } from '@/server/db/client'
import { chapterAudio, chapters, comments, stories, user } from '@/server/db/schema'
import { mediaUrl } from '@/server/media-url'
import type { ChapterRow, CommentRow, PageRef, StoryRow } from '@/server/repo'

// Search text is user input: \ % _ must match literally, as in mock mode's includes().
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`)
export const contains = (col: SQLWrapper, nq: string): SQL => sql`${col} like ${`%${escapeLike(nq)}%`} escape '\\'`

export const iso = (d: Date) => d.toISOString()

// For .catch() on a write: a concurrent request passed the same service pre-check and won the unique constraint,
// so this one gets the 409 the pre-check would have given instead of a 500.
export const conflictOn = (constraint: string, message: string) => (e: unknown): never => {
  if (e instanceof DrizzleQueryError && e.cause instanceof DatabaseError && e.cause.code === '23505' && e.cause.constraint === constraint) {
    throw new AppError('CONFLICT', 409, message)
  }
  throw e
}

// A row referenced by a foreign key vanished between the service's check and the write (a comment deleted meanwhile).
export const missingOn = (constraint: string, message: string) => (e: unknown): never => {
  if (e instanceof DrizzleQueryError && e.cause instanceof DatabaseError && e.cause.code === '23503' && e.cause.constraint === constraint) {
    throw new AppError('NOT_FOUND', 404, message)
  }
  throw e
}

// A genre an admin deleted while a story was being saved with it: the author's form gets the field error, not a 500.
export const genreGone = (e: unknown): never => {
  if (e instanceof DrizzleQueryError && e.cause instanceof DatabaseError && e.cause.code === '23503' && e.cause.constraint === 'story_genres_genre_slug_genres_slug_fk') {
    throw new AppError('VALIDATION_ERROR', 400, 'Dữ liệu không hợp lệ', { genres: 'Chọn 1–4 thể loại' })
  }
  throw e
}

// Ordered like the genre list, which is also how mock mode stores the genres it writes.
// Select-list subqueries name the outer table in plain SQL: drizzle drops the table prefix from columns in a single-table select list.
const genresOf = sql<Genre[]>`coalesce((
  select json_agg(json_build_object('slug', g.slug, 'name', g.name) order by g.position)
  from story_genres sg join genres g on g.slug = sg.genre_slug where sg.story_id = stories.id), '[]'::json)`

export const storyCols = {
  id: stories.id, slug: stories.slug, title: stories.title, type: stories.type, status: stories.status, ownerId: stories.ownerId,
  authorId: stories.authorId, authorName: stories.authorName, translated: stories.translated, editorPick: stories.editorPick,
  summary: stories.summary, description: stories.description, coverKey: stories.coverKey, bannerKey: stories.bannerKey,
  chapterCount: stories.chapterCount, views: stories.views, rating: stories.rating, ratingCount: stories.ratingCount, followers: stories.followers,
  commentCount: stories.commentCount, hasAudio: stories.hasAudio, moderation: stories.moderation, moderationNote: stories.moderationNote, adult: stories.adult,
  createdAt: stories.createdAt, updatedAt: stories.updatedAt, genres: genresOf,
}
export const selectStories = () => db().select(storyCols).from(stories)
type StorySel = Awaited<ReturnType<typeof selectStories>>[number]

export function toStoryRow({ authorId, authorName, bannerKey, coverKey, createdAt, updatedAt, ...r }: StorySel): StoryRow {
  return {
    ...r, author: { id: authorId, name: authorName }, coverKey, coverUrl: mediaUrl(coverKey), bannerUrl: bannerKey === null ? null : mediaUrl(bannerKey),
    createdAt: iso(createdAt), updatedAt: iso(updatedAt),
  }
}

const chapterCols = {
  id: chapters.id, storyId: chapters.storyId, n: chapters.n, title: chapters.title, status: chapters.status,
  updatedAt: chapters.updatedAt, publishedAt: chapters.publishedAt, scheduledAt: chapters.scheduledAt,
  audioKey: chapterAudio.key, durationSec: chapterAudio.durationSec, sizeBytes: chapterAudio.sizeBytes, narrator: chapterAudio.narrator,
}
// List rows leave the body out; detail rows (findChapter*) also carry paragraphs and page keys.
export const selectChapters = () => db().select(chapterCols).from(chapters).leftJoin(chapterAudio, eq(chapterAudio.chapterId, chapters.id))
export const selectChapterDetails = () => db()
  .select({
    ...chapterCols,
    paragraphs: chapters.paragraphs,
    pages: sql<PageRef[] | null>`(select json_agg(json_build_object('key', p.key, 'width', p.width, 'height', p.height) order by p.position)
      from chapter_pages p where p.chapter_id = chapters.id)`,
  })
  .from(chapters).leftJoin(chapterAudio, eq(chapterAudio.chapterId, chapters.id))
type ChapterSel = Awaited<ReturnType<typeof selectChapters>>[number] & Partial<Awaited<ReturnType<typeof selectChapterDetails>>[number]>

export function toChapterRow(r: ChapterSel): ChapterRow {
  const { audioKey, durationSec, sizeBytes, narrator } = r
  // The four audio columns come from one left-joined row, so they are null together.
  const audio = audioKey !== null && durationSec !== null && sizeBytes !== null && narrator !== null
    ? { n: r.n, url: mediaUrl(audioKey), durationSec, sizeBytes, narrator } : null
  return {
    id: r.id, storyId: r.storyId, n: r.n, title: r.title, status: r.status, updatedAt: iso(r.updatedAt), publishedAt: r.publishedAt && iso(r.publishedAt), scheduledAt: r.scheduledAt && iso(r.scheduledAt),
    audio, audioKey: audio && audioKey,
    ...(r.paragraphs && { paragraphs: r.paragraphs }),
    ...(r.pages && { pages: r.pages }),
  }
}

// Name and avatar come from the user row, so a renamed user shows the new name on old comments.
export const selectComments = () => db()
  .select({
    id: comments.id, storyId: comments.storyId, parentId: comments.parentId, body: comments.body, chapterN: comments.chapterN,
    likes: comments.likes, createdAt: comments.createdAt, userId: user.id, userName: user.name, userImage: user.image, userAvatarKey: user.avatarKey,
  })
  .from(comments).innerJoin(user, eq(user.id, comments.userId))
type CommentSel = Awaited<ReturnType<typeof selectComments>>[number]

export function toCommentRow({ userId, userName, userImage, userAvatarKey, createdAt, ...r }: CommentSel): CommentRow {
  return { ...r, user: { id: userId, name: userName, avatarUrl: userAvatarKey ? mediaUrl(userAvatarKey) : userImage }, createdAt: iso(createdAt) }
}
