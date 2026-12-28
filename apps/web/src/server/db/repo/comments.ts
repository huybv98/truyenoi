import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, gte, inArray, isNull, ne, sql } from 'drizzle-orm'
import { AppError } from '@truyenoi/api/errors'
import { db } from '@/server/db/client'
import { commentLikes, commentReports, comments, reviews, stories, user, userBlocks } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { notBlockedBy } from './blocks'
import { missingOn, selectComments, toCommentRow } from './map'
import { notifyReply } from './notifications'
import { lockStory } from './stories'

// Same wording as the services' own existence check.
const COMMENT_GONE = 'Không tìm thấy bình luận'

type CommentMethods = Pick<Repo, 'listCommentPage' | 'countComments' | 'listRecentComments' | 'findComment' | 'insertComment' | 'recentUserTexts' | 'setLike' | 'insertReport'>

export const commentMethods: CommentMethods = {
  async listCommentPage(storyId, o) {
    const where = and(eq(comments.storyId, storyId), isNull(comments.parentId), o.chapterN === undefined ? undefined : eq(comments.chapterN, o.chapterN), notBlockedBy(o.viewerId, comments.userId))
    // Ties fall back to insertion order (seq), like mock mode's stable sort.
    const order = o.sort === 'top' ? [desc(comments.likes), asc(comments.seq)] : [desc(comments.createdAt), asc(comments.seq)]
    const [roots, [{ total }]] = await Promise.all([
      selectComments().where(where).orderBy(...order).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(comments).where(where),
    ])
    const rootIds = roots.map((r) => r.id)
    const replies = rootIds.length
      ? await selectComments().where(and(inArray(comments.parentId, rootIds), notBlockedBy(o.viewerId, comments.userId))).orderBy(asc(comments.createdAt), asc(comments.seq))
      : []
    const shown = [...roots, ...replies]
    const liked = o.viewerId && shown.length
      ? new Set((await db().select({ id: commentLikes.commentId }).from(commentLikes)
        .where(and(eq(commentLikes.userId, o.viewerId), inArray(commentLikes.commentId, shown.map((c) => c.id))))).map((l) => l.id))
      : new Set<string>()
    return { roots: roots.map(toCommentRow), replies: replies.map(toCommentRow), likedIds: shown.filter((c) => liked.has(c.id)).map((c) => c.id), total }
  },
  // Replies inherit their root's chapter, so they count too, as in mock mode.
  async countComments(storyId, o) {
    // A blocked root hides the whole thread, so replies are also checked by their root's writer.
    const rootNotBlocked = o.viewerId === null ? undefined : sql`not exists (select 1 from ${comments} root join ${userBlocks} b on b.blocked_id = root.user_id
      where root.id = ${comments.parentId} and b.user_id = ${o.viewerId})`
    const [{ total }] = await db().select({ total: count() }).from(comments).where(and(
      eq(comments.storyId, storyId), o.chapterN === undefined ? undefined : eq(comments.chapterN, o.chapterN), notBlockedBy(o.viewerId, comments.userId), rootNotBlocked))
    return total
  },
  async listRecentComments(limit, showAdult, viewerId = null) {
    // The home page lists these publicly, so a story waiting for approval, or an 18+ one the viewer hides, must not show through its comments.
    const approved = sql`exists (select 1 from ${stories} where ${stories.id} = ${comments.storyId} and ${stories.moderation} = 'approved'${showAdult ? sql`` : sql` and not ${stories.adult}`})`
    return (await selectComments().where(and(isNull(comments.parentId), approved, notBlockedBy(viewerId, comments.userId))).orderBy(desc(comments.createdAt), asc(comments.seq)).limit(limit)).map(toCommentRow)
  },
  async findComment(id) {
    const [r] = await selectComments().where(eq(comments.id, id)).limit(1)
    return r ? toCommentRow(r) : null
  },
  async recentUserTexts(userId, since) {
    const at = new Date(since)
    const [cs, rs] = await Promise.all([
      db().select({ storyId: comments.storyId, body: comments.body }).from(comments).where(and(eq(comments.userId, userId), gte(comments.createdAt, at))),
      db().select({ storyId: reviews.storyId, body: reviews.body }).from(reviews).where(and(eq(reviews.userId, userId), gte(reviews.updatedAt, at), ne(reviews.body, ''))),
    ])
    return [...cs.map((c) => ({ kind: 'comment' as const, ...c })), ...rs.map((r) => ({ kind: 'review' as const, ...r }))]
  },
  async insertComment(c) {
    const id = randomUUID()
    await db().transaction(async (tx) => {
      // Before the comment row, whose foreign keys hold the parent comment: whoever deletes that one has the story first.
      await lockStory(tx, c.storyId)
      await tx.insert(comments).values({ id, storyId: c.storyId, parentId: c.parentId, userId: c.user.id, body: c.body, chapterN: c.chapterN, createdAt: new Date(c.createdAt) })
      const [s] = await tx.update(stories).set({ commentCount: sql`${stories.commentCount} + 1` }).where(eq(stories.id, c.storyId))
        .returning({ title: stories.title, slug: stories.slug })
      if (c.parentId) await notifyReply(tx, c.parentId, c.user, s, new Date(c.createdAt))
    }).catch(missingOn('comments_parent_id_comments_id_fk', COMMENT_GONE))
    return { ...c, id, likes: 0 }
  },
  // The comment before the like, as when a comment is deleted. Deleting an account holds the user, then their likes, then the
  // comments: with the user first, this one waits for it empty-handed. The like row decides whether anything changed.
  // Not 'for update': a reply share-locks the comment while it holds the story, so everyone writing there would wait too.
  async setLike(commentId, userId, on) {
    return db().transaction(async (tx) => {
      await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('key share')
      const [c] = await tx.select({ likes: comments.likes }).from(comments).where(eq(comments.id, commentId)).for('no key update')
      if (!c) throw new AppError('NOT_FOUND', 404, COMMENT_GONE)
      const changed = on
        ? await tx.insert(commentLikes).values({ commentId, userId }).onConflictDoNothing().returning({ id: commentLikes.commentId })
        : await tx.delete(commentLikes).where(and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, userId))).returning({ id: commentLikes.commentId })
      if (!changed.length) return c.likes
      const likes = c.likes + (on ? 1 : -1)
      await tx.update(comments).set({ likes }).where(eq(comments.id, commentId))
      return likes
    })
  },
  // One report per user per comment; reporting again is not an error. The savepoint keeps a foreign-key failure (comment
  // deleted meanwhile) from aborting a caller's surrounding transaction.
  async insertReport(r) {
    await db().transaction((tx) => tx.insert(commentReports).values({ ...r, createdAt: new Date(r.createdAt) }).onConflictDoNothing())
      .catch(missingOn('comment_reports_comment_id_comments_id_fk', COMMENT_GONE))
  },
}
