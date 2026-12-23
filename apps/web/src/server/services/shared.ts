import { cache } from 'react'
import { vnDateTime } from '@truyenoi/api/author-application'
import type { AdminUser, ChapterListItem, Me, Paginated, Review, StoryDetail, StorySummary } from '@truyenoi/api/types'
import { MAX_CHAPTER_N } from '@truyenoi/api/schemas'
import { AppError } from '@/server/http'
import { getRepo, type ChapterRow, type PageArgs, type ReviewRow, type StoryRow } from '@/server/repo'
import { getViewer } from '@/server/session'
import { deliverSoon } from './push'

export const nowIso = () => new Date().toISOString()

export const notFound = (what = 'Không tìm thấy nội dung') => new AppError('NOT_FOUND', 404, what)
export const forbidden = () => new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
export const invalid = (fields: Record<string, string>) => new AppError('VALIDATION_ERROR', 400, 'Dữ liệu không hợp lệ', fields)

export function toSummary(s: StoryRow): StorySummary {
  return {
    id: s.id, slug: s.slug, title: s.title, type: s.type, status: s.status, coverUrl: s.coverUrl, author: { ...s.author }, genres: s.genres.map((g) => ({ ...g })),
    chapterCount: s.chapterCount, views: s.views, rating: s.rating, ratingCount: s.ratingCount, followers: s.followers, hasAudio: s.hasAudio, translated: s.translated,
    editorPick: s.editorPick, adult: s.adult, summary: s.summary, createdAt: s.createdAt, updatedAt: s.updatedAt,
    ...(s.periodViews !== undefined && { periodViews: s.periodViews }),
  }
}

// Scheduled chapters go live on the first public read after their time, plus the daily cron (spec 2026-12-13-hen-gio-nhap-hang-loat):
// no frequent cron, so the free-tier DB can sleep. At most once a minute per process; a clock that went back runs at once.
const DUE_EVERY_MS = 60_000
let lastDueCheck = -Infinity
export async function publishDue(): Promise<void> {
  const now = Date.now()
  if (now - lastDueCheck < DUE_EVERY_MS && now >= lastDueCheck) return
  lastDueCheck = now
  // A failed publish must not break the page being read; the next check or the cron retries.
  try { await getRepo().publishDueChapters(new Date(now).toISOString()) } catch (e) { console.error('publishDueChapters failed', e) }
  // Also when nothing was due: this is what drains notifications an earlier run had no time for.
  deliverSoon()
}

// Reader lists (library, home "Đọc tiếp") link straight to the story: like queryStories, only approved stories with a published chapter.
export const isListed = (s: StoryRow): boolean => s.moderation === 'approved' && s.chapterCount > 0

// One repo lookup per request: layout existence checks, pages and services share it. Every public story, chapter, comment,
// review, follow and progress call comes through here. A story waiting for approval is asked for again with the session,
// so the Repo can show it to its owner, mods and admins only; approved stories, nearly every lookup, never read the session.
export const findStoryRow = cache(async (slug: string): Promise<StoryRow | null> => {
  await publishDue()
  const repo = getRepo()
  const s = await repo.findStoryBySlug(slug)
  if (!s || s.moderation === 'approved') return s
  return repo.findStoryBySlug(slug, await getViewer())
})

export async function toDetail(s: StoryRow, viewer: StoryDetail['viewer'] = null): Promise<StoryDetail> {
  // Audio is optional per chapter, so "Nghe từ đầu" needs the first narrated chapter, not chapter 1.
  const [latest, firstAudio, tags] = await Promise.all([getRepo().latestChapters(s.id, 5), getRepo().chapterNeighbours(s.id, 0, true), getRepo().storyTags(s.id)])
  return { ...toSummary(s), description: s.description, bannerUrl: s.bannerUrl, commentCount: s.commentCount, latestChapters: latest.map(toChapterItem), firstAudioN: firstAudio.nextN, tags, viewer }
}

export const toChapterItem = (c: ChapterRow): ChapterListItem => ({
  n: c.n, title: c.title, publishedAt: c.publishedAt ?? c.updatedAt, locked: false, priceCoins: null,
  hasAudio: c.audio !== null, audioDurationSec: c.audio?.durationSec ?? null,
})

export const toReview = (r: ReviewRow): Review => ({ id: r.id, user: { ...r.user }, stars: r.stars, body: r.body, createdAt: r.createdAt, updatedAt: r.updatedAt })

// Past this every list is empty anyway; a larger page would overflow the bigint offset (a 500).
export const MAX_PAGE = 1_000_000

// chapters.n and chapter counts are Postgres integers: a larger number in a URL matches nothing, but would fail the query.
export const fitsChapterN = (n: number): boolean => n <= MAX_CHAPTER_N

export function pageArgs(page: number | undefined, pageSize: number | undefined, def: number, max: number): PageArgs {
  return { page: Math.min(MAX_PAGE, Math.max(1, Math.floor(page ?? 1))), pageSize: Math.min(max, Math.max(1, Math.floor(pageSize ?? def))) }
}

export function toPaginated<T>(rows: T[], total: number, p: PageArgs): Paginated<T> {
  return { items: rows, page: p.page, pageSize: p.pageSize, total, hasMore: (p.page - 1) * p.pageSize + rows.length < total }
}

export async function requireUser(viewerId: string | null): Promise<AdminUser> {
  const user = viewerId ? await getRepo().findUser(viewerId) : null
  if (!user) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  return user
}

// An admin who hid this user's reported content may have muted them; comments and reviews wait until the mute ends.
export async function requireNotMuted(userId: string): Promise<void> {
  const until = await getRepo().findMutedUntil(userId)
  if (until && Date.parse(until) > Date.now()) throw new AppError('FORBIDDEN', 403, `Bạn tạm thời không bình luận được tới ${vnDateTime(until)}`)
}

export function requireSession(viewer: Me | null): Me {
  if (!viewer) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  return viewer
}

// Owner or admin only; the role is the SESSION role (the stored role of the mock user can differ). No viewer is 401, a non-owner is 403.
// An owner whose role was taken away keeps ownerId, so the role is checked here too: some routes (audio delete, publish) have no role guard.
export async function requireStoryAccess(storyId: string, viewer: Me | null): Promise<StoryRow> {
  const me = requireSession(viewer)
  if (me.role !== 'author' && me.role !== 'admin') throw forbidden()
  const story = await getRepo().findStoryById(storyId)
  if (!story) throw notFound('Không tìm thấy truyện')
  if (story.ownerId !== me.id && me.role !== 'admin') throw forbidden()
  return story
}
