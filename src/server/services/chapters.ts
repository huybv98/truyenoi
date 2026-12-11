import type { Chapter, ChapterAudio, ChapterListItem, Paginated } from '@/lib/api/types'
import { norm } from '@/lib/text'
import { getRepo } from '@/server/repo'
import { paginate, toChapterItem } from './shared'

interface ListOpts { q?: string; sort?: 'asc' | 'desc'; page?: number; pageSize?: number }

export async function listChapters(slug: string, opts: ListOpts = {}): Promise<Paginated<ChapterListItem> | null> {
  const repo = getRepo()
  const story = await repo.findStoryBySlug(slug)
  if (!story) return null
  const q = opts.q?.trim() ?? ''
  let items = (await repo.listChapters(story.id)).filter((c) => c.status === 'published')
  // Digits-only query matches the chapter number prefix, anything else matches the title.
  if (q) items = items.filter((c) => (/^\d+$/.test(q) ? String(c.n).startsWith(q) : norm(c.title).includes(norm(q))))
  if (opts.sort === 'desc') items.reverse()
  const page = paginate(items, opts.page, opts.pageSize, 50, 100)
  return { ...page, items: page.items.map(toChapterItem) }
}

export async function getChapter(slug: string, n: number): Promise<Chapter | null> {
  const repo = getRepo()
  const story = await repo.findStoryBySlug(slug)
  if (!story) return null
  const published = (await repo.listChapters(story.id)).filter((c) => c.status === 'published')
  const i = published.findIndex((c) => c.n === n)
  if (i < 0) return null
  const ch = published[i]
  const base = {
    story: { slug: story.slug, title: story.title, type: story.type, chapterCount: story.chapterCount },
    n, title: ch.title, prevN: published[i - 1]?.n ?? null, nextN: published[i + 1]?.n ?? null,
    commentCount: (await repo.listComments(story.id)).filter((c) => c.chapterN === n).length,
  }
  const body = await repo.getChapterBody(story, ch)
  return story.type === 'text' ? { ...base, kind: 'text', paragraphs: body.paragraphs ?? [] } : { ...base, kind: 'comic', pages: body.pages ?? [] }
}

export async function getChapterAudio(slug: string, n: number): Promise<ChapterAudio | null> {
  const repo = getRepo()
  const story = await repo.findStoryBySlug(slug)
  const ch = story ? await repo.findChapter(story.id, n) : null
  return ch && ch.status === 'published' ? ch.audio : null
}

// Audio has gaps, so prev/next must skip published chapters without a narration.
export async function getAudioNeighbours(slug: string, n: number): Promise<{ prevN: number | null; nextN: number | null }> {
  const repo = getRepo()
  const story = await repo.findStoryBySlug(slug)
  const ns = story ? (await repo.listChapters(story.id)).filter((c) => c.status === 'published' && c.audio).map((c) => c.n) : []
  return { prevN: ns.filter((x) => x < n).at(-1) ?? null, nextN: ns.find((x) => x > n) ?? null }
}
