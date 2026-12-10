import type { Comment, Paginated } from '@/lib/api/types'
import { AppError } from '@/server/http'
import { getRepo, type CommentRow } from '@/server/repo'
import { invalid, notFound, nowIso, paginate, requireUser } from './shared'

const toComment = (c: CommentRow, liked: boolean, replies: Comment[]): Comment => ({
  id: c.id, user: c.user, body: c.body, chapterN: c.chapterN, likes: c.likes, likedByViewer: liked, createdAt: c.createdAt, replies,
})

interface ListOpts { chapter?: number; sort?: 'new' | 'top'; page?: number; viewerId?: string | null }

export async function listComments(slug: string, opts: ListOpts = {}): Promise<Paginated<Comment> | null> {
  const repo = getRepo()
  const story = await repo.findStoryBySlug(slug)
  if (!story) return null
  const rows = await repo.listComments(story.id)
  const liked = async (c: CommentRow) => !!opts.viewerId && (await repo.hasLike(c.id, opts.viewerId))
  const roots = rows
    .filter((c) => c.parentId === null && (opts.chapter === undefined || c.chapterN === opts.chapter))
    .sort(opts.sort === 'top' ? (a, b) => b.likes - a.likes : (a, b) => b.createdAt.localeCompare(a.createdAt))
  const page = paginate(roots, opts.page, 20, 20, 50)
  const items = await Promise.all(page.items.map(async (r) => {
    const replies = await Promise.all(rows.filter((x) => x.parentId === r.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(async (x) => toComment(x, await liked(x), [])))
    return toComment(r, await liked(r), replies)
  }))
  return { ...page, items }
}

export async function addComment(slug: string, viewerId: string | null, input: { body: string; chapterN?: number; parentId?: string }): Promise<Comment> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  const story = await repo.findStoryBySlug(slug)
  if (!story) throw notFound('Không tìm thấy truyện')
  const body = input.body.trim()
  if (body.length < 1 || body.length > 2000) throw invalid({ body: 'Bình luận dài 1–2000 ký tự' })
  if (input.chapterN !== undefined && (!Number.isInteger(input.chapterN) || input.chapterN < 1 || input.chapterN > story.chapterCount)) throw invalid({ chapterN: 'Chương không tồn tại' })
  let parent: CommentRow | null = null
  if (input.parentId) {
    parent = await repo.findComment(input.parentId)
    if (!parent || parent.storyId !== story.id) throw notFound('Không tìm thấy bình luận')
    // Replies are one level deep: replying to a reply attaches to its root.
    if (parent.parentId) parent = await repo.findComment(parent.parentId)
    if (!parent) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy bình luận')
  }
  const row: CommentRow = {
    id: await repo.nextId('c'), storyId: story.id, parentId: parent?.id ?? null, user: { id: user.id, name: user.name, avatarUrl: null },
    body, chapterN: parent ? parent.chapterN : input.chapterN ?? null, likes: 0, createdAt: nowIso(),
  }
  await repo.insertComment(row)
  await repo.saveStory({ ...story, commentCount: story.commentCount + 1 })
  return toComment(row, false, [])
}

export async function toggleLike(commentId: string, viewerId: string | null, on: boolean): Promise<{ likes: number; likedByViewer: boolean }> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  const c = await repo.findComment(commentId)
  if (!c) throw notFound('Không tìm thấy bình luận')
  const had = await repo.hasLike(commentId, user.id)
  if (had === on) return { likes: c.likes, likedByViewer: on }
  await repo.setLike(commentId, user.id, on)
  const likes = c.likes + (on ? 1 : -1)
  await repo.saveComment({ ...c, likes })
  return { likes, likedByViewer: on }
}

export async function reportComment(commentId: string, viewerId: string | null, reason: string): Promise<void> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  if (!(await repo.findComment(commentId))) throw notFound('Không tìm thấy bình luận')
  const text = reason.trim()
  if (text.length < 1 || text.length > 500) throw invalid({ reason: 'Lý do dài 1–500 ký tự' })
  await repo.insertReport({ commentId, userId: user.id, reason: text, createdAt: nowIso() })
}
