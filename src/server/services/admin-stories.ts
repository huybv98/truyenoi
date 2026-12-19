import type { AdminStory, Me, Moderation, Paginated } from '@/lib/api/types'
import { norm } from '@/lib/text'
import { AppError } from '@/server/http'
import { getRepo, type StoryRow } from '@/server/repo'
import { requireAdmin, toAdminStory } from './admin'
import { TAKEDOWN_NOTE } from './claims'
import { notFound, nowIso, pageArgs, toPaginated } from './shared'

// 'taken-down' is a rejection with the copyright note: only those can be restored here.
export type AdminStoryStatus = Moderation | 'taken-down'
export const ADMIN_STORIES_PAGE = 30

// /quan-tri/truyen: every story whatever its moderation, newest first.
export async function listAdminStories(opts: { q?: string; status?: AdminStoryStatus; adult?: boolean; page?: number } = {}): Promise<Paginated<AdminStory>> {
  const p = pageArgs(opts.page, ADMIN_STORIES_PAGE, ADMIN_STORIES_PAGE, ADMIN_STORIES_PAGE)
  const nq = opts.q ? norm(opts.q) : ''
  const { rows, total } = await getRepo().queryAdminStories({
    ...(nq && { nq }), adult: opts.adult, ...p,
    ...(opts.status === 'taken-down' ? { moderation: 'rejected', note: TAKEDOWN_NOTE } : opts.status && { moderation: opts.status }),
  })
  return toPaginated(rows.map(toAdminStory), total, p)
}

async function findOr404(id: string): Promise<StoryRow> {
  const s = await getRepo().findStoryById(id)
  if (!s) throw notFound('Không tìm thấy truyện')
  return s
}

// "BTV đề cử" in the admin story table.
export async function setStoryFlags(id: string, patch: { editorPick?: boolean }, viewer: Me | null): Promise<AdminStory> {
  requireAdmin(viewer)
  await findOr404(id)
  await getRepo().updateStory(id, { editorPick: patch.editorPick })
  return toAdminStory(await findOr404(id))
}

// Undoes a copyright takedown (the claim turned out wrong). Claims already decided keep their history.
export async function restoreTakenDown(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const s = await findOr404(id)
  const notice = s.ownerId ? { userId: s.ownerId, text: `Truyện ${s.title} đã được khôi phục và hiện công khai trở lại.`, href: `/truyen/${s.slug}`, now: nowIso() } : null
  if (!(await getRepo().restoreStory(s.id, { note: TAKEDOWN_NOTE, notice }))) throw new AppError('CONFLICT', 409, 'Truyện không ở trạng thái bị gỡ')
}
