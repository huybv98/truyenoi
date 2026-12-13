import type { AuthorRef, Genre, Paginated, Period, StoryDetail, StoryQuery, StorySummary } from '@/lib/api/types'
import { norm } from '@/lib/text'
import { vnDay } from '@/lib/vn-day'
import { getRepo } from '@/server/repo'
import { canReview } from './reviews'
import { findStoryRow, pageArgs, publishDue, toDetail, toPaginated, toReview, toSummary } from './shared'

// Windows end today and count today in: "week" is today and the 6 days before it.
const PERIOD_DAYS: Record<Period, number> = { day: 1, week: 7, month: 30 }

export async function queryStories(q: StoryQuery): Promise<Paginated<StorySummary>> {
  await publishDue()
  const p = pageArgs(q.page, q.pageSize, 20, 50)
  const sort = q.sort ?? 'updated'
  // A period only ranks by views; with any other sort it is ignored (spec 2026-12-13-xep-hang).
  const since = sort === 'views' && q.period ? vnDay(new Date(), PERIOD_DAYS[q.period] - 1) : undefined
  const { rows, total } = await getRepo().queryStories(q, sort, p, since)
  return toPaginated(rows.map(toSummary), total, p)
}

export async function storyExists(slug: string): Promise<boolean> {
  return (await findStoryRow(slug)) !== null
}

export async function getStory(slug: string, viewerId: string | null): Promise<StoryDetail | null> {
  const repo = getRepo()
  const s = await findStoryRow(slug)
  if (!s) return null
  let viewer: StoryDetail['viewer'] = null
  if (viewerId) {
    const [p, following, review] = await Promise.all([repo.getProgress(viewerId, s.id), repo.isFollowing(viewerId, s.id), repo.findReview(s.id, viewerId)])
    viewer = {
      following, readChapter: p?.read ?? null, listenChapter: p?.listen ?? null, listenPositionSec: p?.listenPositionSec ?? null,
      review: review && toReview(review), canReview: canReview(s, viewerId, p),
    }
  }
  return toDetail(s, viewer)
}

export async function getRelated(slug: string): Promise<StorySummary[]> {
  const me = await findStoryRow(slug)
  return me ? (await getRepo().relatedStories(me.id, 10)).map(toSummary) : []
}

export const listGenres = (): Promise<Genre[]> => getRepo().listGenres()

export const searchAuthors = (q: string): Promise<AuthorRef[]> => getRepo().searchAuthors(norm(q), 10)
