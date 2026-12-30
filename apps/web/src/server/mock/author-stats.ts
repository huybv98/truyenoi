import { vnDay } from '@/lib/vn-day'
import type { Repo, StoryDayCounts } from '@/server/repo'
import { chaptersOf } from './chapters'
import { dayKey, splitDayKey, st } from './state'

export const authorStatsMethods: Pick<Repo, 'storyDailyStats' | 'readerPlaces'> = {
  async storyDailyStats(storyIds, since) {
    const out = new Map<string, StoryDayCounts>()
    const add = (storyId: string, day: string, k: Exclude<keyof StoryDayCounts, 'storyId' | 'day'>, n = 1) => {
      if (day < since || !storyIds.includes(storyId)) return
      const key = dayKey(storyId, day)
      const d = out.get(key) ?? { storyId, day, views: 0, follows: 0, chapters: 0, comments: 0, reviews: 0 }
      d[k] += n
      out.set(key, d)
    }
    const on = (iso: string) => vnDay(new Date(iso))
    for (const [k, n] of st().dailyViews) { const { storyId, day } = splitDayKey(k); add(storyId, day, 'views', n) }
    for (const followed of st().follows.values()) for (const [storyId, at] of followed) add(storyId, on(at), 'follows')
    for (const id of storyIds) for (const c of chaptersOf(id)) if (c.publishedAt) add(id, on(c.publishedAt), 'chapters')
    for (const c of st().comments) add(c.storyId, on(c.createdAt), 'comments')
    for (const r of st().reviews) add(r.storyId, on(r.createdAt), 'reviews')
    return [...out.values()]
  },
  async readerPlaces(storyId, before) {
    const at = Date.parse(before)
    const lastOld = Math.max(0, ...chaptersOf(storyId).filter((c) => c.publishedAt && Date.parse(c.publishedAt) < at).map((c) => c.n))
    const out = new Map<number, { n: number; readers: number; stopped: number }>()
    for (const [k, p] of st().progress) {
      const n = Math.max(p.read ?? 0, p.listen ?? 0)
      if (!k.endsWith(`|${storyId}`) || !n) continue
      const row = out.get(n) ?? { n, readers: 0, stopped: 0 }
      row.readers += 1
      if (p.lastReadAt && Date.parse(p.lastReadAt) < at && n < lastOld) row.stopped += 1
      out.set(n, row)
    }
    return [...out.values()]
  },
}
