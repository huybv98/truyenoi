import type { AdminReport, Me, Paginated, ReportKind } from '@/lib/api/types'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { requireModerator } from './admin'
import { notFound, pageArgs, toPaginated } from './shared'

// How long "Khóa bình luận của người viết" keeps the writer from commenting and reviewing.
export const MUTE_DAYS = 7
const BODY_MAX = 200
const cut = (s: string) => (s.length > BODY_MAX ? `${s.slice(0, BODY_MAX)}…` : s)

export async function listReports(opts: { page?: number; pageSize?: number } = {}): Promise<Paginated<AdminReport>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryReports(p)
  return toPaginated(rows.map((r) => ({ ...r, body: cut(r.body) })), total, p)
}

const handled = () => new AppError('CONFLICT', 409, 'Báo cáo này đã được xử lý')

async function requireItem(kind: ReportKind, id: string): Promise<void> {
  const repo = getRepo()
  const found = kind === 'comment' ? await repo.findComment(id) : await repo.findReviewById(id)
  if (!found) throw notFound(kind === 'comment' ? 'Không tìm thấy bình luận' : 'Không tìm thấy đánh giá')
}

// Hiding deletes for good (spec: no hidden flag on every read), so only an item someone reported can be hidden here.
export async function hideReported(kind: ReportKind, id: string, mute: boolean, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await requireItem(kind, id)
  const until = mute ? new Date(Date.now() + MUTE_DAYS * 86_400_000).toISOString() : null
  if (!(await getRepo().hideReported(kind, id, until))) throw handled()
}

export async function dismissReports(kind: ReportKind, id: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await requireItem(kind, id)
  if (!(await getRepo().dismissReports(kind, id))) throw handled()
}
