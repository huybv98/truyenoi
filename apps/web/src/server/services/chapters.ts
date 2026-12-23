import type { Chapter, ChapterAudio, ChapterAudioWithNav, ChapterListItem, Paginated } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { getRepo } from '@/server/repo'
import { findStoryRow, fitsChapterN, pageArgs, toChapterItem, toPaginated } from './shared'

interface ListOpts { q?: string; sort?: 'asc' | 'desc'; page?: number; pageSize?: number }

export async function listChapters(slug: string, opts: ListOpts = {}): Promise<Paginated<ChapterListItem> | null> {
  const story = await findStoryRow(slug)
  if (!story) return null
  const p = pageArgs(opts.page, opts.pageSize, 50, 100)
  const { rows, total } = await getRepo().listChapterPage(story.id, { q: opts.q?.trim(), sort: opts.sort ?? 'asc', ...p })
  return toPaginated(rows.map(toChapterItem), total, p)
}

// viewerId only shapes commentCount: it leaves out what the viewer's blocks hide, like the list it stands beside.
export async function getChapter(slug: string, n: number, viewerId: string | null = null): Promise<Chapter | null> {
  const repo = getRepo()
  const story = await findStoryRow(slug)
  if (!story || !fitsChapterN(n)) return null
  const ch = await repo.findChapter(story.id, n)
  if (!ch || ch.status !== 'published') return null
  const base = {
    story: { slug: story.slug, title: story.title, type: story.type, chapterCount: story.chapterCount },
    n, title: ch.title, ...(await repo.chapterNeighbours(story.id, n, false)),
    commentCount: await repo.countComments(story.id, { chapterN: n, viewerId }),
  }
  const body = await repo.getChapterBody(story, ch)
  // Every served chapter counts, prefetch and bots included (spec 6.8: de-duplication waits for P1).
  await repo.incrementViews(story.id, vnDay(new Date()))
  return story.type === 'text' ? { ...base, kind: 'text', paragraphs: body.paragraphs ?? [] } : { ...base, kind: 'comic', pages: body.pages ?? [] }
}

export async function getChapterAudio(slug: string, n: number): Promise<ChapterAudio | null> {
  const repo = getRepo()
  const story = await findStoryRow(slug)
  const ch = story && fitsChapterN(n) ? await repo.findChapter(story.id, n) : null
  return ch && ch.status === 'published' ? ch.audio : null
}

// The listen API: the player moves on to the next chapter by itself, so it needs the title and neighbours too.
export async function getChapterAudioWithNav(slug: string, n: number): Promise<ChapterAudioWithNav | null> {
  const story = await findStoryRow(slug)
  const ch = story && fitsChapterN(n) ? await getRepo().findChapter(story.id, n) : null
  if (!story || !ch || ch.status !== 'published' || !ch.audio) return null
  const nb = await getRepo().chapterNeighbours(story.id, n, true)
  return { ...ch.audio, title: ch.title, ...nb }
}

// Audio has gaps, so prev/next must skip published chapters without a narration.
export async function getAudioNeighbours(slug: string, n: number): Promise<{ prevN: number | null; nextN: number | null }> {
  const story = await findStoryRow(slug)
  return story && fitsChapterN(n) ? getRepo().chapterNeighbours(story.id, n, true) : { prevN: null, nextN: null }
}
