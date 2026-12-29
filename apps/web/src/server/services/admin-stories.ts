import type { AdminStory, Me, Moderation, Paginated } from '@truyenoi/api/types'
import { norm } from '@truyenoi/api/text'
import { AppError } from '@/server/http'
import { getRepo, type StoryRow } from '@/server/repo'
import { requireAdmin, toAdminStory } from './admin'
import { isTakenDown, TAKEDOWN_NOTES } from './claims'
import { BANNER_RATIO, BANNER_RATIO_SLACK } from '@/lib/upload'
import { deliverSoon } from './push'
import { invalid, notFound, nowIso, pageArgs, toPaginated } from './shared'
import { payerFor, verifyNewKeys } from './uploads'

// 'taken-down' is a rejection with one of the takedown notes: only those can be restored here.
export type AdminStoryStatus = Moderation | 'taken-down'
export const ADMIN_STORIES_PAGE = 30

// /quan-tri/truyen: every story whatever its moderation, newest first.
export async function listAdminStories(opts: { q?: string; status?: AdminStoryStatus; adult?: boolean; page?: number } = {}): Promise<Paginated<AdminStory>> {
  const p = pageArgs(opts.page, ADMIN_STORIES_PAGE, ADMIN_STORIES_PAGE, ADMIN_STORIES_PAGE)
  const nq = opts.q ? norm(opts.q) : ''
  const { rows, total } = await getRepo().queryAdminStories({
    ...(nq && { nq }), adult: opts.adult, ...p,
    ...(opts.status === 'taken-down' ? { moderation: 'rejected', notes: TAKEDOWN_NOTES } : opts.status && { moderation: opts.status }),
  })
  return toPaginated(rows.map(toAdminStory), total, p)
}

async function findOr404(id: string): Promise<StoryRow> {
  const s = await getRepo().findStoryById(id)
  if (!s) throw notFound('Không tìm thấy truyện')
  return s
}

const ratioOk = (w: number, h: number) => h > 0 && Math.abs(w / h - BANNER_RATIO) <= BANNER_RATIO * BANNER_RATIO_SLACK

// "BTV đề cử" and the home carousel banner in the admin story table. A new banner is checked and measured like a cover,
// billed to the story's owner; null removes the banner and frees its file.
export async function setStoryFlags(id: string, patch: { editorPick?: boolean; bannerKey?: string | null }, viewer: Me | null): Promise<AdminStory> {
  const me = requireAdmin(viewer)
  const s = await findOr404(id)
  const key = patch.bannerKey
  if (key) {
    const f = (await verifyNewKeys('banner', [key], payerFor(s, me), 'bannerKey')).get(key)
    if (!f?.width || !f.height || !ratioOk(f.width, f.height)) {
      // It can never be attached now, so cleanup may delete it right away.
      await getRepo().markUploads([key], 'orphaned')
      throw invalid({ bannerKey: 'Ảnh banner phải có tỉ lệ 3:1' })
    }
  }
  await getRepo().updateStory(id, { editorPick: patch.editorPick, bannerKey: key })
  return toAdminStory(await findOr404(id))
}

// Undoes a takedown (the claim or the reports turned out wrong). Claims already decided keep their history.
export async function restoreTakenDown(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const s = await findOr404(id)
  const notice = s.ownerId ? { userId: s.ownerId, text: `Truyện ${s.title} đã được khôi phục và hiện công khai trở lại.`, href: `/truyen/${s.slug}`, now: nowIso() } : null
  if (!isTakenDown(s) || !(await getRepo().restoreStory(s.id, { note: s.moderationNote!, notice }))) throw new AppError('CONFLICT', 409, 'Truyện không ở trạng thái bị gỡ')
  deliverSoon()
}
