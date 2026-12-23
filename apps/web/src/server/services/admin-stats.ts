import type { Me, StorySummary } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { getRepo, type DayCounts } from '@/server/repo'
import { requireAdmin } from './admin'
import { toSummary } from './shared'

export const STATS_DAYS = 30
export const TOP_STORIES = 10
export interface AdminStats { days: DayCounts[]; top: (StorySummary & { periodViews: number })[] }

// /quan-tri/thong-ke: every one of the last 30 Vietnam days, newest first, plus the most read stories of the last 7 days (18+ included).
export async function getAdminStats(viewer: Me | null): Promise<AdminStats> {
  requireAdmin(viewer)
  const now = new Date()
  const [counts, top] = await Promise.all([
    getRepo().dailyStats(vnDay(now, STATS_DAYS - 1)),
    getRepo().queryStories({ showAdult: true }, 'views', { page: 1, pageSize: TOP_STORIES }, vnDay(now, 6)),
  ])
  const byDay = new Map(counts.map((d) => [d.day, d]))
  const days = Array.from({ length: STATS_DAYS }, (_, i) => {
    const day = vnDay(now, i)
    return byDay.get(day) ?? { day, users: 0, stories: 0, chapters: 0, comments: 0, reviews: 0, views: 0 }
  })
  return { days, top: top.rows.map((s) => ({ ...toSummary(s), periodViews: s.periodViews ?? 0 })) }
}
