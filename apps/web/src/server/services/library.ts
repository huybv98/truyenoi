import type { LibraryItem, ReadMode } from '@truyenoi/api/types'
import { getRepo, type StoryRow } from '@/server/repo'
import { findStoryRow, invalid, isListed, notFound, nowIso, requireUser, toSummary } from './shared'

export async function getLibrary(viewerId: string | null, tab: 'reading' | 'following'): Promise<LibraryItem[]> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  // A story taken down, waiting for approval or with nothing published would only lead to a 404.
  const listed = async (ids: string[]) => new Map((await repo.findStoriesByIds(ids)).filter(isListed).map((s) => [s.id, s]))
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
export async function saveProgress(slug: string, viewerId: string | null, input: { mode: ReadMode; n: number; positionSec?: number; offset?: number; page?: number; force?: boolean }): Promise<void> {
  const repo = getRepo()
  const user = await requireUser(viewerId)
  const s = await findStoryRow(slug)
  if (!s) throw notFound('Không tìm thấy truyện')
  if (!Number.isInteger(input.n) || input.n < 1 || input.n > s.chapterCount) throw invalid({ n: 'Chương không tồn tại' })
  if (input.offset !== undefined && !(input.offset >= 0 && input.offset <= 1)) throw invalid({ offset: 'Vị trí phải từ 0 đến 1' })
  if (input.page !== undefined && !(Number.isInteger(input.page) && input.page >= 1)) throw invalid({ page: 'Số trang không hợp lệ' })
  const read = input.mode === 'read'
  // Before the no-backwards check: re-reading an older chapter still clears its notice, and progress is sent at most every 2 s,
  // so a fast scroll may skip chapters: everything up to n counts as read.
  await repo.markChapterNotificationsRead(user.id, s.slug, input.n)
  // One repo write, not read-then-write: a read and a listen save racing must not undo each other.
  await repo.advanceProgress(user.id, s.id, {
    mode: input.mode, n: input.n, positionSec: input.positionSec ?? 0,
    offset: read && input.offset !== undefined ? Math.round(input.offset * 100) / 100 : null, page: read ? input.page ?? null : null, force: input.force ?? false, at: nowIso() })
}

// Where "Đọc tiếp" lands: the saved chapter and the place inside it. null for a guest, an unknown story or nothing read.
export async function getReadResume(slug: string, viewerId: string | null): Promise<{ n: number; offset: number | null; page: number | null } | null> {
  const s = viewerId ? await findStoryRow(slug) : null
  const p = s && viewerId ? await getRepo().getProgress(viewerId, s.id) : null
  return p?.read ? { n: p.read, offset: p.readOffset, page: p.readPage } : null
}
