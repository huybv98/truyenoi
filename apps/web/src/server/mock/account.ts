import { AppError } from '@truyenoi/api/errors'
import { ADMIN_KEPT_MESSAGE } from '@/server/auth-policy'
import type { Repo } from '@/server/repo'
import { mockDb, MOCK_USER_ID } from './data'
import { recount, splitDayKey, st, storyRow } from './state'

// Mock mode has one account to sign in with: signing in after deleting it creates it again, empty.
export function ensureMockUser() {
  if (!st().users.some((u) => u.id === MOCK_USER_ID)) st().users.push({ ...mockDb.users.find((u) => u.id === MOCK_USER_ID)! })
}

export const accountMethods: Pick<Repo, 'deleteStory' | 'deleteAccount'> = {
  // What Postgres does through foreign keys, row by row.
  async deleteAccount(userId) {
    const s = st()
    const me = s.users.find((u) => u.id === userId)
    if (!me) return false
    if (me.role === 'admin') throw new AppError('CONFLICT', 409, ADMIN_KEPT_MESSAGE)
    for (const own of s.stories.filter((x) => x.ownerId === userId)) await accountMethods.deleteStory(own.id)

    const isMine = (c: { user: { id: string } }) => c.user.id === userId
    const roots = new Set(s.comments.filter(isMine).map((c) => c.id))
    const goneComments = new Set(s.comments.filter((c) => isMine(c) || (c.parentId !== null && roots.has(c.parentId))).map((c) => c.id))
    const commented = new Set(s.comments.filter((c) => goneComments.has(c.id)).map((c) => c.storyId))
    s.comments = s.comments.filter((c) => !goneComments.has(c.id))
    for (const id of commented) storyRow(id)!.commentCount = s.comments.filter((c) => c.storyId === id).length
    s.reports = s.reports.filter((r) => r.userId !== userId && !goneComments.has(r.commentId))

    const liked = new Set<string>()
    for (const l of [...s.likes]) {
      const [commentId, by] = l.split('|')
      if (by === userId) liked.add(commentId)
      if (by === userId || goneComments.has(commentId)) s.likes.delete(l)
    }
    for (const c of s.comments) if (liked.has(c.id)) c.likes = [...s.likes].filter((l) => l.startsWith(`${c.id}|`)).length

    const goneReviews = s.reviews.filter(isMine)
    const goneReviewIds = new Set(goneReviews.map((r) => r.id))
    s.reviews = s.reviews.filter((r) => !isMine(r))
    s.reviewReports = s.reviewReports.filter((r) => r.userId !== userId && !goneReviewIds.has(r.reviewId))
    for (const r of goneReviews) recount(r.storyId)

    const followed = s.follows.get(userId)?.keys() ?? []
    s.follows.delete(userId)
    for (const id of followed) storyRow(id)!.followers = [...s.follows.values()].filter((set) => set.has(id)).length

    s.chapterReports = s.chapterReports.filter((r) => r.userId !== userId)
    s.storyReports = s.storyReports.filter((r) => r.userId !== userId)
    s.userReports = s.userReports.filter((r) => r.userId !== userId && r.reportedId !== userId)
    s.blocks = s.blocks.filter((b) => b.userId !== userId && b.blockedId !== userId)
    s.notices = s.notices.filter((n) => n.userId !== userId)
    const undecide = <T extends { decidedBy: string | null }>(row: T): T => (row.decidedBy === userId ? { ...row, decidedBy: null } : row)
    s.applications = s.applications.filter((a) => a.userId !== userId).map(undecide)
    s.claims = s.claims.map((c) => undecide(c.userId === userId ? { ...c, userId: null } : c))
    for (const k of [...s.progress.keys()]) if (k.startsWith(`${userId}|`)) s.progress.delete(k)
    for (const byUser of [s.notificationReads, s.mutes, s.bans, s.avatars, s.showAdult, s.readerSettings, s.notify]) byUser.delete(userId)
    s.users = s.users.filter((u) => u.id !== userId)
    return true
  },
  async deleteStory(id) {
    st().stories = st().stories.filter((s) => s.id !== id)
    st().chapters.delete(id)
    const gone = new Set(st().comments.filter((c) => c.storyId === id).map((c) => c.id))
    st().comments = st().comments.filter((c) => c.storyId !== id)
    // Drop rows that point at the deleted story or its comments so nothing dangles.
    st().reports = st().reports.filter((r) => !gone.has(r.commentId))
    for (const l of [...st().likes]) if (gone.has(l.slice(0, l.indexOf('|')))) st().likes.delete(l)
    const goneReviews = new Set(st().reviews.filter((r) => r.storyId === id).map((r) => r.id))
    st().reviews = st().reviews.filter((r) => r.storyId !== id)
    st().reviewReports = st().reviewReports.filter((r) => !goneReviews.has(r.reviewId))
    st().claims = st().claims.filter((c) => c.storyId !== id)
    st().storyTags.delete(id)
    st().chapterReports = st().chapterReports.filter((r) => !r.chapterId.startsWith(`${id}:`))
    st().storyReports = st().storyReports.filter((r) => r.storyId !== id)
    for (const set of st().follows.values()) set.delete(id)
    for (const k of [...st().progress.keys()]) if (k.endsWith(`|${id}`)) st().progress.delete(k)
    for (const k of [...st().dailyViews.keys()]) if (splitDayKey(k).storyId === id) st().dailyViews.delete(k)
  },
}
