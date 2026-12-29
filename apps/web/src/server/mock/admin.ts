import { norm } from '@truyenoi/api/text'
import { vnDay } from '@/lib/vn-day'
import type { DayCounts, Repo } from '@/server/repo'
import { chaptersOf } from './chapters'
import { pageOf, pushNotice, st, storyRow } from './state'

export const adminStoryMethods: Pick<Repo, 'queryAdminStories' | 'restoreStory' | 'dailyStats'> = {
  // Stable sort: equal times keep insertion order, as seq does in Postgres.
  async queryAdminStories(o) {
    const nq = o.nq
    const all = st().stories.filter((s) =>
      (!nq || norm(s.title).includes(nq) || norm(s.author.name).includes(nq)) &&
      (!o.moderation || s.moderation === o.moderation) &&
      (!o.notes || (s.moderationNote !== null && o.notes.includes(s.moderationNote))) &&
      (o.adult === undefined || s.adult === o.adult))
    return pageOf(all.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), o)
  },
  async restoreStory(id, d) {
    const s = storyRow(id)
    if (s?.moderation !== 'rejected' || s.moderationNote !== d.note) return false
    s.moderation = 'approved'
    s.moderationNote = null
    if (d.notice) pushNotice(d.notice)
    return true
  },
  // Mock users carry no creation time (Better Auth does not run here), so new users always count 0.
  async dailyStats(since) {
    const days = new Map<string, DayCounts>()
    const add = (day: string, k: Exclude<keyof DayCounts, 'day'>, n = 1) => {
      if (day < since) return
      const d = days.get(day) ?? { day, users: 0, stories: 0, chapters: 0, comments: 0, reviews: 0, views: 0 }
      d[k] += n
      days.set(day, d)
    }
    const on = (iso: string) => vnDay(new Date(iso))
    for (const s of st().stories) {
      add(on(s.createdAt), 'stories')
      for (const c of chaptersOf(s.id)) if (c.publishedAt) add(on(c.publishedAt), 'chapters')
    }
    for (const c of st().comments) add(on(c.createdAt), 'comments')
    for (const r of st().reviews) add(on(r.createdAt), 'reviews')
    for (const [key, n] of st().dailyViews) add(key.slice(key.lastIndexOf('|') + 1), 'views', n)
    return [...days.values()]
  },
}
