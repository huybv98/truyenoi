import type { AdminOverview, AdminStory, AdminUser, DuplicateCandidate, Me, Moderation, Paginated, Role } from '@truyenoi/api/types'
import { norm } from '@truyenoi/api/text'
import { AppError } from '@/server/http'
import { getRepo, type StoryRow } from '@/server/repo'
import { deliverSoon } from './push'
import { forbidden, invalid, notFound, nowIso, pageArgs, requireSession, toPaginated, toSummary } from './shared'
import { storageUsage } from './usage'

export async function getAdminOverview(): Promise<AdminOverview> {
  return { ...(await getRepo().adminCounts()), storage: await storageUsage() }
}

// A mute that has run out no longer stops anyone, so the admin table does not show it.
const live = (u: AdminUser): AdminUser => ({ ...u, mutedUntil: u.mutedUntil && Date.parse(u.mutedUntil) > Date.now() ? u.mutedUntil : null })

export async function listUsers(opts: { q?: string; role?: Role; page?: number; pageSize?: number } = {}): Promise<Paginated<AdminUser>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryUsers({ nq: opts.q ? norm(opts.q) : undefined, role: opts.role, ...p })
  return toPaginated(rows.map(live), total, p)
}

export async function updateUser(id: string, patch: { role?: Role; imageQuotaBytes?: number | null; audioQuotaBytes?: number | null }, viewer: Me | null): Promise<AdminUser> {
  // Demoting yourself would lock the only admin session out of this screen.
  if (patch.role !== undefined && viewer?.id === id) throw new AppError('FORBIDDEN', 403, 'Không thể đổi vai trò của chính bạn')
  const u = await getRepo().updateUser(id, patch)
  if (!u) throw notFound('Không tìm thấy người dùng')
  return live(u)
}

// "Gỡ khóa" in the users table: the user may comment and review again at once.
export async function unmuteUser(id: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  if (!(await getRepo().updateUser(id, { mutedUntil: null }))) throw notFound('Không tìm thấy người dùng')
}

// Out on every device and by every way of signing in, until unbanned. What they wrote stays.
export async function banUser(id: string, viewer: Me | null): Promise<void> {
  if (requireAdmin(viewer).id === id) throw new AppError('FORBIDDEN', 403, 'Không thể khóa tài khoản của chính bạn')
  if (!(await getRepo().banUser(id, nowIso()))) throw notFound('Không tìm thấy người dùng')
}

export async function unbanUser(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  if (!(await getRepo().updateUser(id, { bannedAt: null }))) throw notFound('Không tìm thấy người dùng')
}

export async function listDuplicates(): Promise<DuplicateCandidate[]> {
  const repo = getRepo()
  const out: DuplicateCandidate[] = []
  for (const { story, original } of await repo.duplicatePairs()) {
    const owner = story.ownerId ? await repo.findUser(story.ownerId) : null
    out.push({ story: toSummary(story), uploader: owner?.name ?? story.author.name, duplicateOf: toSummary(original) })
  }
  return out
}

export function requireAdmin(viewer: Me | null): Me {
  const me = requireSession(viewer)
  if (me.role !== 'admin') throw forbidden()
  return me
}

// Mods handle the report queue, lift mutes and review pending stories; everything else on the admin screens stays admin-only.
export function requireModerator(viewer: Me | null): Me {
  const me = requireSession(viewer)
  if (me.role !== 'admin' && me.role !== 'mod') throw forbidden()
  return me
}

export async function mergeStory(id: string, intoId: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const repo = getRepo()
  if (id === intoId) throw invalid({ intoId: 'Không thể gộp truyện vào chính nó' })
  if (!(await repo.findStoryById(id))) throw notFound('Không tìm thấy truyện')
  if (!(await repo.findStoryById(intoId))) throw notFound('Không tìm thấy truyện đích')
  await repo.mergeStory(id, intoId)
}

export async function deleteStory(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const repo = getRepo()
  if (!(await repo.findStoryById(id))) throw notFound('Không tìm thấy truyện')
  await repo.deleteStory(id)
}

export const toAdminStory = (s: StoryRow): AdminStory => ({ ...toSummary(s), moderation: s.moderation, moderationNote: s.moderationNote, bannerUrl: s.bannerUrl })

export async function listModerationStories(opts: { moderation?: Moderation; page?: number; pageSize?: number } = {}): Promise<Paginated<AdminStory>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryModeration({ moderation: opts.moderation ?? 'pending', ...p })
  return toPaginated(rows.map(toAdminStory), total, p)
}

// Shared with author applications: a rejection always tells the person why.
export function rejectNote(note: string): string {
  const t = note.trim()
  if (!t) throw invalid({ note: 'Nhập lý do từ chối' })
  if (t.length > 500) throw invalid({ note: 'Lý do tối đa 500 ký tự' })
  return t
}

export const notPending = (what: string) => new AppError('CONFLICT', 409, `${what} không còn chờ duyệt`)

async function decideStory(id: string, moderation: 'approved' | 'rejected', note: string | null): Promise<void> {
  const repo = getRepo()
  const s = await repo.findStoryById(id)
  if (!s) throw notFound('Không tìm thấy truyện')
  const said = moderation === 'approved'
    ? { text: `Truyện ${s.title} đã được duyệt và hiện công khai.`, href: `/truyen/${s.slug}` }
    : { text: `Truyện ${s.title} bị từ chối: ${note}`, href: '/tac-gia' }
  // A seeded story without an owner has no one to tell.
  const notice = s.ownerId ? { userId: s.ownerId, now: nowIso(), ...said } : null
  if (!(await repo.decideStory(s.id, { moderation, note, notice }))) throw notPending('Truyện')
  deliverSoon()
}

export async function approveStory(id: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await decideStory(id, 'approved', null)
}

export async function rejectStory(id: string, note: string, viewer: Me | null): Promise<void> {
  requireModerator(viewer)
  await decideStory(id, 'rejected', rejectNote(note))
}
