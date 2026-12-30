import type { AdminAuthorApplication, AuthorApplication, AuthorApplicationInput, Me, Moderation, Paginated } from '@truyenoi/api/types'
import { authorLabel } from '@truyenoi/api/author-name'
import { applicationErrors, normalizeApplication, reapplyAt, vnDateTime } from '@truyenoi/api/author-application'
import { AppError } from '@/server/http'
import { getRepo, type ApplicationRow } from '@/server/repo'
import { notPending, rejectNote, requireAdmin } from './admin'
import { deliverSoon } from './push'
import { invalid, notFound, nowIso, pageArgs, requireSession, toPaginated } from './shared'

const toApplication = (a: ApplicationRow): AuthorApplication => ({
  id: a.id, penName: a.penName, intro: a.intro, sampleUrl: a.sampleUrl, status: a.status, note: a.note, createdAt: a.createdAt, decidedAt: a.decidedAt,
})
const conflict = (message: string) => new AppError('CONFLICT', 409, message)
export const MOD_CANNOT_APPLY = 'Tài khoản kiểm duyệt không đăng ký tác giả được, hãy liên hệ quản trị viên'

export async function getMyApplication(viewer: Me | null): Promise<AuthorApplication | null> {
  const a = await getRepo().findLatestApplication(requireSession(viewer).id)
  return a && toApplication(a)
}

// The session role decides, like the author area: a stored role the session does not carry yet changes nothing.
export async function submitApplication(viewer: Me | null, input: AuthorApplicationInput): Promise<AuthorApplication> {
  const repo = getRepo()
  const me = requireSession(viewer)
  if (me.role === 'author' || me.role === 'admin') throw conflict('Bạn đã có quyền đăng truyện')
  // A user has one role, so approving would turn a mod into an author and silently drop the moderation rights.
  if (me.role === 'mod') throw conflict(MOD_CANNOT_APPLY)
  const fields = applicationErrors(input)
  if (Object.keys(fields).length) throw invalid(fields)
  const last = await repo.findLatestApplication(me.id)
  if (last?.status === 'pending') throw conflict('Bạn đã có một đơn đang chờ duyệt')
  if (last?.status === 'rejected' && last.decidedAt && Date.now() < Date.parse(reapplyAt(last.decidedAt))) {
    throw conflict(`Bạn có thể gửi lại đơn từ ${vnDateTime(reapplyAt(last.decidedAt))}`)
  }
  return toApplication(await repo.insertApplication({ userId: me.id, ...normalizeApplication(input), now: nowIso() }))
}

export async function listAuthorApplications(opts: { status?: Moderation; page?: number; pageSize?: number } = {}): Promise<Paginated<AdminAuthorApplication>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryApplications({ status: opts.status ?? 'pending', ...p })
  return toPaginated(rows.map((a) => ({ ...toApplication(a), user: { id: a.userId, ...a.user } })), total, p)
}

async function decide(id: string, viewer: Me, status: 'approved' | 'rejected', note: string | null): Promise<void> {
  const repo = getRepo()
  const a = await repo.findApplication(id)
  if (!a) throw notFound('Không tìm thấy đơn đăng ký')
  const notice = status === 'approved'
    ? { userId: a.userId, text: 'Đơn đăng ký tác giả của bạn đã được duyệt. Bạn có thể đăng truyện ngay.', href: '/tac-gia', now: nowIso() }
    : { userId: a.userId, text: `Đơn đăng ký tác giả của bạn bị từ chối: ${note}`, href: '/toi/dang-ky-tac-gia', now: nowIso() }
  // The pen name they applied with is what new stories start from; one the account already chose stays.
  const authorName = status === 'approved' ? authorLabel({ kind: 'person', name: a.penName }) : undefined
  if (!(await repo.decideApplication(a.id, { status, authorName, note, by: viewer.id, now: notice.now, notice }))) throw notPending('Đơn đăng ký')
  deliverSoon()
}

export async function approveApplication(id: string, viewer: Me | null): Promise<void> {
  await decide(id, requireAdmin(viewer), 'approved', null)
}

export async function rejectApplication(id: string, note: string, viewer: Me | null): Promise<void> {
  const me = requireAdmin(viewer)
  await decide(id, me, 'rejected', rejectNote(note))
}
