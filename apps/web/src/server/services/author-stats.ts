import type { Me } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { getRepo, type StoryDayCounts } from '@/server/repo'
import { STATS_DAYS } from './admin-stats'
import { requireAuthor } from './author'
import { requireStoryAccess } from './shared'

export const STOPPED_AFTER_DAYS = 14
export const TOP_STOPS = 10

export type AuthorDay = Omit<StoryDayCounts, 'storyId'>
export interface AuthorStoryStats { id: string; title: string; views7: number; views30: number; views: number; followers: number; rating: number; ratingCount: number }
export interface AuthorStats { days: AuthorDay[]; stories: AuthorStoryStats[] }
// Counts only: an author never learns who read how far.
export interface ReaderStats { readers: number; caughtUp: number; stopped: number; stops: { n: number; readers: number }[] }
export interface StoryStats { id: string; title: string; days: AuthorDay[]; readers: ReaderStats }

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

// /tac-gia/truyen/{id}/thong-ke. Someone stopped when they have been quiet for two weeks although the next chapter was out by then;
// a reader who finished everything and waits for the author is not one of them.
export async function getStoryStats(storyId: string, viewer: Me | null): Promise<StoryStats> {
  const s = await requireStoryAccess(storyId, viewer)
  const now = new Date()
  const [rows, places] = await Promise.all([
    getRepo().storyDailyStats([s.id], vnDay(now, STATS_DAYS - 1)),
    getRepo().readerPlaces(s.id, new Date(now.getTime() - STOPPED_AFTER_DAYS * 86_400_000).toISOString()),
  ])
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
  return {
    id: s.id, title: s.title, days: fillDays(rows, now),
    readers: {
      readers: sum(places.map((p) => p.readers)),
      caughtUp: sum(places.filter((p) => p.n >= s.chapterCount).map((p) => p.readers)),
      stopped: sum(places.map((p) => p.stopped)),
      stops: places.filter((p) => p.stopped > 0).sort((a, b) => b.stopped - a.stopped || a.n - b.n).slice(0, TOP_STOPS).map((p) => ({ n: p.n, readers: p.stopped })),
    },
  }
}
