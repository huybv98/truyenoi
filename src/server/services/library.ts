import type { LibraryItem, ReadMode } from '@/lib/api/types'
import { getRepo, type StoryRow } from '@/server/repo'
import { findStoryRow, invalid, notFound, nowIso, requireUser, toSummary } from './shared'

export async function getLibrary(viewerId: string | null, tab: 'reading' | 'following'): Promise<LibraryItem[]> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  // Stories with nothing published yet stay out of reader lists, like queryStories.
  const listed = async (ids: string[]) => new Map((await repo.findStoriesByIds(ids)).filter((s) => s.chapterCount > 0).map((s) => [s.id, s]))
  const item = (s: StoryRow, read: number | null, lastReadAt: string | null): LibraryItem =>
    ({ story: toSummary(s), readChapter: read, lastReadAt, newChapters: read === null ? 0 : Math.max(0, s.chapterCount - read) })
  if (tab === 'reading') {
    // Listen-only progress has read === null and belongs to the audio player, not the reading tab.
    const rows = (await repo.listProgress(user.id)).filter((p) => p.progress.read !== null && p.progress.lastReadAt !== null)
    const byId = await listed(rows.map((p) => p.storyId))
    return rows
      .filter((p) => byId.has(p.storyId))
      .map((p) => item(byId.get(p.storyId)!, p.progress.read, p.progress.lastReadAt))
      .sort((a, b) => b.lastReadAt!.localeCompare(a.lastReadAt!))
  }
  const following = await repo.listFollowing(user.id)
  const byId = await listed(following)
  const items: LibraryItem[] = []
  for (const id of following) {
    const s = byId.get(id)
    if (!s) continue
    const p = await repo.getProgress(user.id, id)
    items.push(item(s, p?.read ?? null, p?.lastReadAt ?? null))
  }
  return items.sort((a, b) => Date.parse(b.story.updatedAt) - Date.parse(a.story.updatedAt))
}

export async function setFollow(slug: string, viewerId: string | null, on: boolean): Promise<{ following: boolean }> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  const s = await findStoryRow(slug)
  if (!s) throw notFound('Không tìm thấy truyện')
  await repo.setFollowing(user.id, s.id, on)
  return { following: on }
}

// Progress never moves backwards unless force is set.
export async function saveProgress(slug: string, viewerId: string | null, input: { mode: ReadMode; n: number; positionSec?: number; force?: boolean }): Promise<void> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  const s = await findStoryRow(slug)
  if (!s) throw notFound('Không tìm thấy truyện')
  if (!Number.isInteger(input.n) || input.n < 1 || input.n > s.chapterCount) throw invalid({ n: 'Chương không tồn tại' })
  // Before the no-backwards check: re-reading an older chapter still clears its notice, and progress is sent at most every 2 s,
  // so a fast scroll may skip chapters: everything up to n counts as read.
  await repo.markChapterNotificationsRead(user.id, s.slug, input.n)
  const cur = (await repo.getProgress(user.id, s.id)) ?? { read: null, listen: null, listenPositionSec: null, lastReadAt: null }
  const old = input.mode === 'read' ? cur.read : cur.listen
  if (!input.force && old !== null && input.n < old) return
  const next = { ...cur, lastReadAt: nowIso() }
  if (input.mode === 'read') next.read = input.n
  else { next.listen = input.n; next.listenPositionSec = input.positionSec ?? 0 }
  await repo.setProgress(user.id, s.id, next)
}
