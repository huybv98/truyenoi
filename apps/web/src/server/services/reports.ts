import type { AdminReport, Me, Paginated, ReportKind } from '@truyenoi/api/types'
import { chapterReportReasonSchema } from '@truyenoi/api/schemas'
import { reasonLabel } from '@truyenoi/api/chapter-report'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { requireModerator } from './admin'
import { notFound, pageArgs, toPaginated } from './shared'

// How long "Khóa bình luận của người viết" keeps the writer from commenting and reviewing.
export const MUTE_DAYS = 7
const BODY_MAX = 200
const cut = (s: string) => (s.length > BODY_MAX ? `${s.slice(0, BODY_MAX)}…` : s)

// /api/v1 is additive only: older clients know comment and review, so chapter rows come only to callers that ask for them.
const DEFAULT_KINDS: ReportKind[] = ['comment', 'review']

export async function listReports(opts: { page?: number; pageSize?: number; kinds?: ReportKind[] } = {}): Promise<Paginated<AdminReport>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryReports({ ...p, kinds: opts.kinds ?? DEFAULT_KINDS })
  return toPaginated(rows.map((r) => ({ ...r, body: cut(r.body), reasons: r.kind === 'chapter' ? r.reasons.map(chapterReason) : r.reasons })), total, p)
}

// The repo gives a chapter report as `code` or `code: note`; the queue shows the reason's label.
function chapterReason(raw: string): string {
  const at = raw.indexOf(':')
  const code = at < 0 ? raw : raw.slice(0, at)
  const parsed = chapterReportReasonSchema.safeParse(code)
  return parsed.success ? reasonLabel(parsed.data) + (at < 0 ? '' : raw.slice(at)) : raw
}

const handled = () => new AppError('CONFLICT', 409, 'Báo cáo này đã được xử lý')

async function requireItem(kind: ReportKind, id: string): Promise<void> {
  const repo = getRepo()
  const found = kind === 'comment' ? await repo.findComment(id) : kind === 'review' ? await repo.findReviewById(id) : await repo.findChapterById(id)
  if (!found) throw notFound(kind === 'comment' ? 'Không tìm thấy bình luận' : kind === 'review' ? 'Không tìm thấy đánh giá' : 'Không tìm thấy chương')
}

// Hiding deletes for good (spec: no hidden flag on every read), so only an item someone reported can be hidden here.
export async function hideReported(kind: ReportKind, id: string, mute: boolean, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  // A reported chapter is the author's to fix; the queue only closes its reports ("Đã sửa").
  if (kind === 'chapter') throw new AppError('VALIDATION_ERROR', 400, 'Chương bị báo lỗi không ẩn được; tác giả sửa chương rồi đóng báo cáo')
  await requireItem(kind, id)
  const until = mute ? new Date(Date.now() + MUTE_DAYS * 86_400_000).toISOString() : null
  if (!(await getRepo().hideReported(kind, id, until))) throw handled()
}

export async function dismissReports(kind: ReportKind, id: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await requireItem(kind, id)
  if (!(await getRepo().dismissReports(kind, id))) throw handled()
}
