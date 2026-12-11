import type { AuthorRef, Genre, Paginated, StoryDetail, StoryQuery, StorySummary } from '@/lib/api/types'
import { cache } from 'react'
import { norm } from '@/lib/text'
import { getRepo, type StoryRow } from '@/server/repo'
import { paginate, toChapterItem, toSummary } from './shared'

const SORTS: Record<NonNullable<StoryQuery['sort']>, (a: StoryRow, b: StoryRow) => number> = {
  updated: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  views: (a, b) => b.views - a.views,
  rating: (a, b) => b.rating - a.rating || b.views - a.views,
}

export async function queryStories(q: StoryQuery): Promise<Paginated<StorySummary>> {
  const nq = q.q ? norm(q.q) : ''
  const na = q.author ? norm(q.author) : ''
  const items = (await getRepo().listStories())
    .filter((s) =>
      // Stories with nothing published yet stay visible only in the author area.
      s.chapterCount > 0 &&
      (!nq || norm(s.title).includes(nq) || norm(s.author.name).includes(nq)) &&
      (!q.type || (q.type === 'audio' ? s.hasAudio : s.type === q.type)) &&
      (!q.status || s.status === q.status) &&
      (!q.genres?.length || q.genres.every((g) => s.genres.some((x) => x.slug === g))) &&
      (q.minChapters === undefined || s.chapterCount >= q.minChapters) &&
      (q.maxChapters === undefined || s.chapterCount <= q.maxChapters) &&
      (!na || s.author.id === q.author || norm(s.author.name) === na) &&
      (q.translated === undefined || s.translated === q.translated) &&
      (q.editorPick === undefined || s.editorPick === q.editorPick))
    .sort(SORTS[q.sort ?? 'updated'])
  const page = paginate(items, q.page, q.pageSize, 20, 50)
  return { ...page, items: page.items.map(toSummary) }
}

// One repo lookup per request: the [slug] layout's existence check and the page share it.
const findStoryRow = cache((slug: string) => getRepo().findStoryBySlug(slug))

export async function storyExists(slug: string): Promise<boolean> {
  return (await findStoryRow(slug)) !== null
}

export async function getStory(slug: string, viewerId: string | null): Promise<StoryDetail | null> {
  const repo = getRepo()
  const s = await findStoryRow(slug)
  if (!s) return null
  const latest = (await repo.listChapters(s.id)).filter((c) => c.status === 'published').slice(-5).reverse()
  let viewer: StoryDetail['viewer'] = null
  if (viewerId) {
    const p = await repo.getProgress(viewerId, s.id)
    viewer = { following: await repo.isFollowing(viewerId, s.id), readChapter: p?.read ?? null, listenChapter: p?.listen ?? null, listenPositionSec: p?.listenPositionSec ?? null }
  }
  return { ...toSummary(s), description: s.description, bannerUrl: s.bannerUrl, commentCount: s.commentCount, latestChapters: latest.map(toChapterItem), viewer }
}

// Same author first, then shared genres (more overlap first), at most 10.
export async function getRelated(slug: string): Promise<StorySummary[]> {
  const all = await getRepo().listStories()
  const me = all.find((s) => s.slug === slug)
  if (!me) return []
  const overlap = (s: StoryRow) => s.genres.filter((g) => me.genres.some((x) => x.slug === g.slug)).length
  return all
    .filter((s) => s.id !== me.id && s.chapterCount > 0 && (s.author.id === me.author.id || overlap(s) > 0))
    .sort((a, b) => Number(b.author.id === me.author.id) - Number(a.author.id === me.author.id) || overlap(b) - overlap(a) || b.views - a.views)
    .slice(0, 10)
    .map(toSummary)
}

export const listGenres = (): Promise<Genre[]> => getRepo().listGenres()

export async function searchAuthors(q: string): Promise<AuthorRef[]> {
  const nq = norm(q)
  const seen = new Map<string, AuthorRef>()
  for (const s of await getRepo().listStories()) if (s.chapterCount > 0 && norm(s.author.name).includes(nq)) seen.set(s.author.id, s.author)
  return [...seen.values()].slice(0, 10)
}
