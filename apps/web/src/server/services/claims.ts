import type { AdminCopyrightClaim, ClaimStatus, CopyrightClaim, CopyrightClaimInput, Me, Moderation, Paginated } from '@truyenoi/api/types'
import { claimErrors, normalizeClaim } from '@truyenoi/api/copyright-claim'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { requireAdmin } from './admin'
import { deliverSoon } from './push'
import { findStoryRow, invalid, notFound, nowIso, pageArgs, requireSession, toPaginated } from './shared'

// The author area shows these as the rejection reason: taken down over a copyright claim, or by an admin in the report queue.
export const TAKEDOWN_NOTE = 'Gỡ do khiếu nại bản quyền'
export const REPORT_TAKEDOWN_NOTE = 'Gỡ do vi phạm quy định nội dung'
export const TAKEDOWN_NOTES = [TAKEDOWN_NOTE, REPORT_TAKEDOWN_NOTE]
// Not a rejection its author can fix: only an admin restores the story.
export const isTakenDown = (s: { moderation: Moderation; moderationNote: string | null }): boolean =>
  s.moderation === 'rejected' && s.moderationNote !== null && TAKEDOWN_NOTES.includes(s.moderationNote)

export async function submitClaim(slug: string, viewer: Me | null, input: CopyrightClaimInput): Promise<CopyrightClaim> {
  const me = requireSession(viewer)
  const fields = claimErrors(input)
  if (Object.keys(fields).length) throw invalid(fields)
  const story = await findStoryRow(slug)
  if (!story) throw notFound('Không tìm thấy truyện')
  const c = await getRepo().insertClaim({ storyId: story.id, userId: me.id, ...normalizeClaim(input), now: nowIso() })
  return { id: c.id, status: c.status, createdAt: c.createdAt }
}

export async function listClaims(opts: { status?: ClaimStatus; page?: number; pageSize?: number } = {}): Promise<Paginated<AdminCopyrightClaim>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryClaims({ status: opts.status ?? 'open', ...p })
  return toPaginated(rows.map((c) => ({
    id: c.id, status: c.status, createdAt: c.createdAt, story: { id: c.storyId, ...c.story }, userId: c.userId, name: c.name, email: c.email,
    description: c.description, evidenceUrl: c.evidenceUrl, decidedAt: c.decidedAt,
  })), total, p)
}

async function decide(id: string, viewer: Me | null, status: 'removed' | 'dismissed'): Promise<void> {
  const me = requireAdmin(viewer)
  const repo = getRepo()
  const c = await repo.findClaim(id)
  if (!c) throw notFound('Không tìm thấy khiếu nại')
  const now = nowIso()
  // The claim goes with its story (cascade), so the story is there; one without an owner has no one to tell.
  const s = status === 'removed' ? await repo.findStoryById(c.storyId) : null
  const notice = s?.ownerId ? { userId: s.ownerId, text: `Truyện ${s.title} đã bị gỡ do khiếu nại bản quyền.`, href: '/tac-gia', now } : null
  const note = status === 'removed' ? TAKEDOWN_NOTE : null
  if (!(await repo.decideClaim(c.id, { status, by: me.id, now, note, notice }))) throw new AppError('CONFLICT', 409, 'Khiếu nại này đã được xử lý')
  if (notice) deliverSoon()
}

export const removeClaimedStory = (id: string, viewer: Me | null) => decide(id, viewer, 'removed')
export const dismissClaim = (id: string, viewer: Me | null) => decide(id, viewer, 'dismissed')
