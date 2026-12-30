import type { Me } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { getRepo, type StoryDayCounts } from '@/server/repo'
import { STATS_DAYS } from './admin-stats'
import { requireAuthor } from './author'

export type AuthorDay = Omit<StoryDayCounts, 'storyId'>
export interface AuthorStoryStats { id: string; title: string; views7: number; views30: number; views: number; followers: number; rating: number; ratingCount: number }
export interface AuthorStats { days: AuthorDay[]; stories: AuthorStoryStats[] }

// Every one of the last 30 Vietnam days, newest first, summed over the stories in `rows`.
function fillDays(rows: StoryDayCounts[], now: Date): AuthorDay[] {
  const days = Array.from({ length: STATS_DAYS }, (_, i): AuthorDay => ({ day: vnDay(now, i), views: 0, follows: 0, chapters: 0, comments: 0, reviews: 0 }))
  const byDay = new Map(days.map((d) => [d.day, d]))
  for (const r of rows) {
    const d = byDay.get(r.day)
    if (!d) continue
    for (const k of ['views', 'follows', 'chapters', 'comments', 'reviews'] as const) d[k] += r[k]
  }
  return days
}

// /tac-gia/thong-ke: the viewer's own stories, whatever their moderation, the most read of the last 30 days first.
export async function getAuthorStats(viewer: Me | null): Promise<AuthorStats> {
  const user = await requireAuthor(viewer)
  const repo = getRepo()
  const now = new Date()
  const owned = await repo.listStoriesByOwner(user.id)
  const rows = await repo.storyDailyStats(owned.map((s) => s.id), vnDay(now, STATS_DAYS - 1))
  const week = vnDay(now, 6)
  const reads = (id: string, since = '') => rows.reduce((n, r) => (r.storyId === id && r.day >= since ? n + r.views : n), 0)
  const stories = owned.map((s) => ({
    id: s.id, title: s.title, views7: reads(s.id, week), views30: reads(s.id), views: s.views, followers: s.followers, rating: s.rating, ratingCount: s.ratingCount,
  }))
  return { days: fillDays(rows, now), stories: stories.sort((a, b) => b.views30 - a.views30) }
}
