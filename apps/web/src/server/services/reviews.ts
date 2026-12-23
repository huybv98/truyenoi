import type { Paginated, Review } from '@truyenoi/api/types'
import { AppError } from '@/server/http'
import { getRepo, type ProgressRow, type StoryRow } from '@/server/repo'
import { findStoryRow, invalid, notFound, nowIso, pageArgs, requireNotMuted, requireUser, toPaginated, toReview } from './shared'
import { assertNotSpam } from './spam'

// The story's owner is its author; author.id is a pen-name key, not a user id. Reading or listening to any chapter counts.
export const canReview = (s: StoryRow, userId: string, p: ProgressRow | null): boolean =>
  s.ownerId !== userId && p !== null && (p.read !== null || p.listen !== null)

export async function listReviews(slug: string, opts: { page?: number; pageSize?: number; viewerId?: string | null } = {}): Promise<Paginated<Review> | null> {
  const story = await findStoryRow(slug)
  if (!story) return null
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().listReviewPage(story.id, { ...p, viewerId: opts.viewerId ?? null })
  return toPaginated(rows.map(toReview), total, p)
}

export async function saveReview(slug: string, viewerId: string | null, input: { stars: number; body?: string }): Promise<Review> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  await requireNotMuted(user.id)
  const story = await findStoryRow(slug)
  if (!story) throw notFound('Không tìm thấy truyện')
  if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) throw invalid({ stars: 'Chọn từ 1 đến 5 sao' })
  const body = (input.body ?? '').trim()
  if (body.length > 2000) throw invalid({ body: 'Nhận xét tối đa 2000 ký tự' })
  if (story.ownerId === user.id) throw new AppError('FORBIDDEN', 403, 'Bạn không thể chấm truyện của chính mình')
  if (!canReview(story, user.id, await repo.getProgress(user.id, story.id))) throw new AppError('FORBIDDEN', 403, 'Đọc ít nhất 1 chương để chấm điểm')
  if (body) await assertNotSpam(user.id, body, story.id)
  const row = await repo.saveReview({ storyId: story.id, user: { id: user.id, name: user.name, avatarUrl: null }, stars: input.stars, body, now: nowIso() })
  return toReview(row)
}

export async function deleteReview(slug: string, viewerId: string | null): Promise<void> {
  const user = await requireUser(viewerId)
  const story = await findStoryRow(slug)
  if (!story) throw notFound('Không tìm thấy truyện')
  await getRepo().deleteReview(story.id, user.id)
}

export async function reportReview(id: string, viewerId: string | null, reason: string): Promise<void> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  if (!(await repo.findReviewById(id))) throw notFound('Không tìm thấy đánh giá')
  const text = reason.trim()
  if (text.length < 1 || text.length > 500) throw invalid({ reason: 'Lý do dài 1–500 ký tự' })
  await repo.insertReviewReport({ reviewId: id, userId: user.id, reason: text, createdAt: nowIso() })
}
