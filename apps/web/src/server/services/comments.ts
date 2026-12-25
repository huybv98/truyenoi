import type { Comment, CommentPage, Paginated } from '@truyenoi/api/types'
import { getRepo, type CommentRow } from '@/server/repo'
import { assertNotSpam } from './spam'
import { deliverSoon } from './push'
import { findStoryRow, fitsChapterN, invalid, notFound, nowIso, pageArgs, requireNotMuted, requireUser, toPaginated } from './shared'

const toComment = (c: CommentRow, liked: boolean, replies: Comment[]): Comment => ({
  id: c.id, user: c.user, body: c.body, chapterN: c.chapterN, likes: c.likes, likedByViewer: liked, createdAt: c.createdAt, replies,
})

interface ListOpts { chapter?: number; sort?: 'new' | 'top'; page?: number; viewerId?: string | null }

async function pageOf(storyId: string, opts: ListOpts): Promise<Paginated<Comment>> {
  const p = pageArgs(opts.page, 20, 20, 50)
  if (opts.chapter !== undefined && !fitsChapterN(opts.chapter)) return toPaginated([], 0, p)
  const { roots, replies, likedIds, total } = await getRepo().listCommentPage(storyId, { chapterN: opts.chapter, sort: opts.sort ?? 'new', viewerId: opts.viewerId ?? null, ...p })
  const liked = new Set(likedIds)
  const items = roots.map((r) => toComment(r, liked.has(r.id), replies.filter((x) => x.parentId === r.id).map((x) => toComment(x, liked.has(x.id), []))))
  return toPaginated(items, total, p)
}

export async function listComments(slug: string, opts: ListOpts = {}): Promise<Paginated<Comment> | null> {
  const story = await findStoryRow(slug)
  return story && pageOf(story.id, opts)
}

// Replies inherit their root's chapter, so this counts them too, matching the reader's "Bình luận chương N (x)" link.
export const countChapterComments = async (storyId: string, n: number, viewerId: string | null): Promise<number> =>
  (fitsChapterN(n) ? getRepo().countComments(storyId, { chapterN: n, viewerId }) : 0)

// The number beside the story's comment list: the public count less what this viewer's blocks hide from the list.
export async function countVisibleComments(story: { id: string; commentCount: number }, viewerId: string): Promise<number> {
  const repo = getRepo()
  const [all, seen] = await Promise.all([repo.countComments(story.id, { viewerId: null }), repo.countComments(story.id, { viewerId })])
  return story.commentCount - (all - seen)
}

// The answer of GET /stories/{slug}/comments, and what the web's comments page shows: a page, and the number beside the list.
// `total` counts root comments only (it pages them); `commentCount` counts replies too, like story.commentCount.
export async function listCommentsWithCount(slug: string, opts: ListOpts = {}): Promise<Required<CommentPage> | null> {
  const story = await findStoryRow(slug)
  if (!story) return null
  const viewerId = opts.viewerId ?? null
  const [page, commentCount] = await Promise.all([
    pageOf(story.id, opts),
    opts.chapter !== undefined ? countChapterComments(story.id, opts.chapter, viewerId)
      : viewerId === null ? story.commentCount : countVisibleComments(story, viewerId),
  ])
  return { ...page, commentCount }
}

export async function addComment(slug: string, viewerId: string | null, input: { body: string; chapterN?: number; parentId?: string }): Promise<Comment> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  await requireNotMuted(user.id)
  const story = await findStoryRow(slug)
  if (!story) throw notFound('Không tìm thấy truyện')
  const body = input.body.trim()
  if (body.length < 1 || body.length > 2000) throw invalid({ body: 'Bình luận dài 1–2000 ký tự' })
  await assertNotSpam(user.id, body)
  if (input.chapterN !== undefined && (!Number.isInteger(input.chapterN) || input.chapterN < 1 || input.chapterN > story.chapterCount)) throw invalid({ chapterN: 'Chương không tồn tại' })
  let parent: CommentRow | null = null
  if (input.parentId) {
    parent = await repo.findComment(input.parentId)
    if (!parent || parent.storyId !== story.id) throw notFound('Không tìm thấy bình luận')
    // Replies are one level deep: replying to a reply attaches to its root.
    if (parent.parentId) parent = await repo.findComment(parent.parentId)
    if (!parent) throw notFound('Không tìm thấy bình luận')
  }
  const row = await repo.insertComment({
    storyId: story.id, parentId: parent?.id ?? null, user: { id: user.id, name: user.name, avatarUrl: null },
    body, chapterN: parent ? parent.chapterN : input.chapterN ?? null, createdAt: nowIso(),
  })
  if (parent) deliverSoon()
  return toComment(row, false, [])
}

export async function toggleLike(commentId: string, viewerId: string | null, on: boolean): Promise<{ likes: number; likedByViewer: boolean }> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  if (!(await repo.findComment(commentId))) throw notFound('Không tìm thấy bình luận')
  return { likes: await repo.setLike(commentId, user.id, on), likedByViewer: on }
}

export async function reportComment(commentId: string, viewerId: string | null, reason: string): Promise<void> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  if (!(await repo.findComment(commentId))) throw notFound('Không tìm thấy bình luận')
  const text = reason.trim()
  if (text.length < 1 || text.length > 500) throw invalid({ reason: 'Lý do dài 1–500 ký tự' })
  await repo.insertReport({ commentId, userId: user.id, reason: text, createdAt: nowIso() })
}
