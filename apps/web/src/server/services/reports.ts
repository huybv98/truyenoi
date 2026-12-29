import type { AdminReport, Me, Paginated, ReportKind, StoryReportInput, UserReportInput } from '@truyenoi/api/types'
import { CHAPTER_REPORT_REASONS, NOTE_MAX } from '@truyenoi/api/chapter-report'
import { STORY_REPORT_REASONS, USER_REPORT_REASONS } from '@truyenoi/api/content-report'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { requireAdmin, requireModerator } from './admin'
import { REPORT_TAKEDOWN_NOTE } from './claims'
import { deliverSoon } from './push'
import { findStoryRow, invalid, notFound, nowIso, pageArgs, toPaginated } from './shared'

// How long "Khóa bình luận của người viết" keeps the writer from commenting and reviewing.
export const MUTE_DAYS = 7
const BODY_MAX = 200
const cut = (s: string) => (s.length > BODY_MAX ? `${s.slice(0, BODY_MAX)}…` : s)

// /api/v1 is additive only: older clients know comment and review, so rows of every later kind come only to callers that ask
// for them.
const DEFAULT_KINDS: ReportKind[] = ['comment', 'review']

export async function listReports(opts: { page?: number; pageSize?: number; kinds?: ReportKind[] } = {}): Promise<Paginated<AdminReport>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryReports({ ...p, kinds: opts.kinds ?? DEFAULT_KINDS })
  return toPaginated(rows.map((r) => ({ ...r, body: cut(r.body), reasons: r.reasons.map((x) => reasonText(r.kind, x)) })), total, p)
}

const REASONS: Partial<Record<ReportKind, { value: string; label: string }[]>> = { chapter: CHAPTER_REPORT_REASONS, story: STORY_REPORT_REASONS, user: USER_REPORT_REASONS }

// The repo gives a report of these kinds as `code` or `code: note`; the queue shows the reason's label. Others are free text.
function reasonText(kind: ReportKind, raw: string): string {
  const [code] = raw.split(':', 1)
  const label = REASONS[kind]?.find((r) => r.value === code)?.label
  return label === undefined ? raw : label + raw.slice(code.length)
}

function cleanNote(note: string | null | undefined): string | null {
  const t = note?.trim() || null
  if (t && t.length > NOTE_MAX) throw invalid({ note: `Ghi chú tối đa ${NOTE_MAX} ký tự` })
  return t
}
const refused = (message: string) => new AppError('FORBIDDEN', 403, message)

// The author and the reported person are never told, and a second report changes nothing. A story is reported by whoever its
// page is open to: the same 404, and the 18+ gate.
export async function reportStory(slug: string, viewer: Me, input: StoryReportInput): Promise<void> {
  const note = cleanNote(input.note)
  const s = await findStoryRow(slug)
  if (!s) throw notFound(MISSING.story)
  if (s.ownerId === viewer.id) throw refused('Bạn không thể báo cáo truyện của chính mình')
  if (s.adult && !viewer.showAdult) throw refused('Truyện 18+ đang ẩn theo cài đặt của bạn')
  await getRepo().insertStoryReport({ storyId: s.id, userId: viewer.id, reason: input.reason, note, createdAt: nowIso() })
}

export async function reportUser(id: string, viewer: Me, input: UserReportInput): Promise<void> {
  const note = cleanNote(input.note)
  if (id === viewer.id) throw refused('Bạn không thể báo cáo chính mình')
  if (!(await getRepo().findUser(id))) throw notFound(MISSING.user)
  await getRepo().insertUserReport({ reportedId: id, userId: viewer.id, reason: input.reason, note, createdAt: nowIso() })
}

const MISSING: Record<ReportKind, string> = {
  comment: 'Không tìm thấy bình luận', review: 'Không tìm thấy đánh giá', chapter: 'Không tìm thấy chương', story: 'Không tìm thấy truyện', user: 'Không tìm thấy người dùng',
}
const handled = () => new AppError('CONFLICT', 409, 'Báo cáo này đã được xử lý')

async function requireItem(kind: ReportKind, id: string): Promise<void> {
  const repo = getRepo()
  const find: Record<ReportKind, () => Promise<object | null>> = {
    comment: () => repo.findComment(id), review: () => repo.findReviewById(id), chapter: () => repo.findChapterById(id), story: () => repo.findStoryById(id), user: () => repo.findUser(id),
  }
  if (!(await find[kind]())) throw notFound(MISSING[kind])
}

// Hiding deletes for good (spec: no hidden flag on every read), so only an item someone reported can be hidden here.
// A story is taken down instead, as after a copyright claim, and a person is always muted, whatever `mute` says.
export async function hideReported(kind: ReportKind, id: string, mute: boolean, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  // A reported chapter is the author's to fix; the queue only closes its reports ("Đã sửa").
  if (kind === 'chapter') throw new AppError('VALIDATION_ERROR', 400, 'Chương bị báo lỗi không ẩn được; tác giả sửa chương rồi đóng báo cáo')
  if (kind === 'story') return takeDownStory(id, viewer)
  await requireItem(kind, id)
  const until = mute || kind === 'user' ? new Date(Date.now() + MUTE_DAYS * 86_400_000).toISOString() : null
  if (!(await getRepo().hideReported(kind, id, until))) throw handled()
}

// Taking a published story down is an admin's right, here as for a copyright claim.
async function takeDownStory(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const s = await getRepo().findStoryById(id)
  if (!s) throw notFound(MISSING.story)
  // The author learns that the story is down, never that someone reported it.
  const notice = s.ownerId ? { userId: s.ownerId, text: `Truyện ${s.title} đã bị gỡ do vi phạm quy định nội dung.`, href: '/tac-gia', now: nowIso() } : null
  if (!(await getRepo().takeDownReported(id, { note: REPORT_TAKEDOWN_NOTE, notice }))) throw handled()
  if (notice) deliverSoon()
}

export async function dismissReports(kind: ReportKind, id: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await requireItem(kind, id)
  if (!(await getRepo().dismissReports(kind, id))) throw handled()
}
