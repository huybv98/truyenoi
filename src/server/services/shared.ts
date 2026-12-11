import type { AdminUser, ChapterListItem, Me, Paginated, StorySummary } from '@/lib/api/types'
import { AppError } from '@/server/http'
import { getRepo, type ChapterRow, type StoryRow } from '@/server/repo'

export const nowIso = () => new Date().toISOString()

export const notFound = (what = 'Không tìm thấy nội dung') => new AppError('NOT_FOUND', 404, what)
export const forbidden = () => new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
export const invalid = (fields: Record<string, string>) => new AppError('VALIDATION_ERROR', 400, 'Dữ liệu không hợp lệ', fields)

export function toSummary(s: StoryRow): StorySummary {
  return {
    id: s.id, slug: s.slug, title: s.title, type: s.type, status: s.status, coverUrl: s.coverUrl, author: s.author, genres: s.genres,
    chapterCount: s.chapterCount, views: s.views, rating: s.rating, followers: s.followers, hasAudio: s.hasAudio, translated: s.translated,
    editorPick: s.editorPick, summary: s.summary, createdAt: s.createdAt, updatedAt: s.updatedAt,
  }
}

export const toChapterItem = (c: ChapterRow): ChapterListItem => ({
  n: c.n, title: c.title, publishedAt: c.publishedAt ?? c.updatedAt, locked: false, priceCoins: null,
  hasAudio: c.audio !== null, audioDurationSec: c.audio?.durationSec ?? null,
})

export function paginate<T>(all: T[], page: number | undefined, pageSize: number | undefined, def: number, max: number): Paginated<T> {
  const size = Math.min(max, Math.max(1, Math.floor(pageSize ?? def)))
  const p = Math.max(1, Math.floor(page ?? 1))
  const items = all.slice((p - 1) * size, p * size)
  return { items, page: p, pageSize: size, total: all.length, hasMore: (p - 1) * size + items.length < all.length }
}

export async function requireUser(viewerId: string | null): Promise<AdminUser> {
  const user = viewerId ? await getRepo().findUser(viewerId) : null
  if (!user) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  return user
}

export function requireSession(viewer: Me | null): Me {
  if (!viewer) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  return viewer
}

// Owner or admin only; the role is the SESSION role (the stored role of the mock user can differ). No viewer is 401, a non-owner is 403.
export async function requireStoryAccess(storyId: string, viewer: Me | null): Promise<StoryRow> {
  const me = requireSession(viewer)
  const story = await getRepo().findStoryById(storyId)
  if (!story) throw notFound('Không tìm thấy truyện')
  if (story.ownerId !== me.id && me.role !== 'admin') throw forbidden()
  return story
}
