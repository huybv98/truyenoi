import type { AuthorRef, Genre, Paginated, Period, StoryDetail, StoryQuery, StorySummary, Tag } from '@truyenoi/api/types'
import { MAX_CHAPTER_N } from '@truyenoi/api/schemas'
import { norm, slugify } from '@truyenoi/api/text'
import { vnDay } from '@/lib/vn-day'
import { getRepo } from '@/server/repo'
import { getViewer } from '@/server/session'
import { canReview } from './reviews'
import { findStoryRow, pageArgs, publishDue, toDetail, toPaginated, toReview, toSummary } from './shared'

// Windows end today and count today in: "week" is today and the 6 days before it.
const PERIOD_DAYS: Record<Period, number> = { day: 1, week: 7, month: 30 }

// showAdult is the viewer's "Hiện truyện 18+" setting (Me.showAdult); guests and callers without a viewer leave 18+ stories out.
export async function queryStories(q: StoryQuery, showAdult = false): Promise<Paginated<StorySummary>> {
  await publishDue()
  const p = pageArgs(q.page, q.pageSize, 20, 50)
  const sort = q.sort ?? 'updated'
  // A period only ranks by views; with any other sort it is ignored (spec 2026-12-13-xep-hang).
  const since = sort === 'views' && q.period ? vnDay(new Date(), PERIOD_DAYS[q.period] - 1) : undefined
  // chapter_count is an integer column: clamping keeps the same answer without overflowing the query.
  const clamp = (v: number | undefined) => (v === undefined ? v : Math.min(v, MAX_CHAPTER_N))
  const { rows, total } = await getRepo().queryStories({ ...q, minChapters: clamp(q.minChapters), maxChapters: clamp(q.maxChapters), showAdult }, sort, p, since)
  return toPaginated(rows.map(toSummary), total, p)
}

// generateMetadata runs even when the layout shows the 18+ gate instead of the page, so it must not reveal (or count) what the gate hides.
export async function storyOpenToViewer(slug: string): Promise<boolean> {
  return (await storyGate(slug, (await getViewer())?.showAdult ?? false)) === 'open'
}

// What a story's pages show: null for no such story, 'adult' for the 18+ gate (spec 2026-12-13-pwa-18), 'open' otherwise.
export async function storyGate(slug: string, showAdult: boolean): Promise<'open' | 'adult' | null> {
  const s = await findStoryRow(slug)
  return !s ? null : s.adult && !showAdult ? 'adult' : 'open'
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
      readOffset: p?.readOffset ?? null, readPage: p?.readPage ?? null,
      review: review && toReview(review), canReview: canReview(s, viewerId, p), isOwner: s.ownerId === viewerId,
    }
  }
  return toDetail(s, viewer)
}

export async function getRelated(slug: string, showAdult = false): Promise<StorySummary[]> {
  const me = await findStoryRow(slug)
  return me ? (await getRepo().relatedStories(me.id, 10, showAdult)).map(toSummary) : []
}

export const listGenres = (): Promise<Genre[]> => getRepo().listGenres()

export const searchAuthors = (q: string): Promise<AuthorRef[]> => getRepo().searchAuthors(norm(q), 10)

// Suggestions for the story form's tag field; matched on the slug, so accents and case do not matter.
export async function searchTags(q: string): Promise<Tag[]> {
  const part = slugify(q)
  return part ? getRepo().searchTags(part, 10) : []
}
