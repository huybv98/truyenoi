import type { Repo } from '@/server/repo'
import { splitDayKey, st } from './state'

export const accountMethods: Pick<Repo, 'deleteStory'> = {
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
    for (const set of st().follows.values()) set.delete(id)
    for (const k of [...st().progress.keys()]) if (k.endsWith(`|${id}`)) st().progress.delete(k)
    for (const k of [...st().dailyViews.keys()]) if (splitDayKey(k).storyId === id) st().dailyViews.delete(k)
  },
}
