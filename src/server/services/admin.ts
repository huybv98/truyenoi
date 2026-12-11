import type { AdminOverview, AdminUser, DuplicateCandidate, Me, Paginated, Role } from '@/lib/api/types'
import { blockedKinds } from '@/lib/admin'
import { norm } from '@/lib/text'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { forbidden, invalid, notFound, pageArgs, requireSession, toPaginated, toSummary } from './shared'

const R2_LIMIT = 10 * 1024 ** 3
const DB_LIMIT = 0.5 * 1024 ** 3
const WORKER_USED = 12_345
const WORKER_LIMIT = 100_000

export async function getAdminOverview(): Promise<AdminOverview> {
  const repo = getRepo()
  const { image: imageBytes, audio: audioBytes } = await repo.storageUsed()
  return {
    ...(await repo.adminCounts()),
    storage: {
      r2: { imageBytes, audioBytes, limitBytes: R2_LIMIT },
      db: { usedBytes: await repo.dbSizeBytes(), limitBytes: DB_LIMIT },
      workerRequestsToday: { used: WORKER_USED, limit: WORKER_LIMIT },
      blocked: blockedKinds(imageBytes + audioBytes, R2_LIMIT, WORKER_USED, WORKER_LIMIT),
    },
  }
}

export async function listUsers(opts: { q?: string; role?: Role; page?: number; pageSize?: number } = {}): Promise<Paginated<AdminUser>> {
  const p = pageArgs(opts.page, opts.pageSize, 20, 50)
  const { rows, total } = await getRepo().queryUsers({ nq: opts.q ? norm(opts.q) : undefined, role: opts.role, ...p })
  return toPaginated(rows, total, p)
}

export async function updateUser(id: string, patch: { role?: Role; imageQuotaBytes?: number | null; audioQuotaBytes?: number | null }, viewer: Me | null): Promise<AdminUser> {
  // Demoting yourself would lock the only admin session out of this screen.
  if (patch.role !== undefined && viewer?.id === id) throw new AppError('FORBIDDEN', 403, 'Không thể đổi vai trò của chính bạn')
  const repo = getRepo()
  const u = await repo.findUser(id)
  if (!u) throw notFound('Không tìm thấy người dùng')
  // Spread field by field: Object.fromEntries would widen the patch to `any`.
  const next: AdminUser = {
    ...u,
    ...(patch.role !== undefined && { role: patch.role }),
    ...(patch.imageQuotaBytes !== undefined && { imageQuotaBytes: patch.imageQuotaBytes }),
    ...(patch.audioQuotaBytes !== undefined && { audioQuotaBytes: patch.audioQuotaBytes }),
  }
  await repo.saveUser(next)
  return next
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

function requireAdmin(viewer: Me | null) {
  if (requireSession(viewer).role !== 'admin') throw forbidden()
}

// shortcut: merge only removes the duplicate; moving its followers and comments waits for the real backend.
export async function mergeStory(id: string, intoId: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const repo = getRepo()
  if (id === intoId) throw invalid({ intoId: 'Không thể gộp truyện vào chính nó' })
  if (!(await repo.findStoryById(id))) throw notFound('Không tìm thấy truyện')
  if (!(await repo.findStoryById(intoId))) throw notFound('Không tìm thấy truyện đích')
  await repo.deleteStory(id)
}

export async function deleteStory(id: string, viewer: Me | null): Promise<void> {
  requireAdmin(viewer)
  const repo = getRepo()
  if (!(await repo.findStoryById(id))) throw notFound('Không tìm thấy truyện')
  await repo.deleteStory(id)
}
