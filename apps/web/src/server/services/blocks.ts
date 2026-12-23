import type { BlockedUser } from '@truyenoi/api/types'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { notFound, nowIso, requireUser } from './shared'

export async function listBlocked(viewerId: string | null): Promise<BlockedUser[]> {
  const me = await requireUser(viewerId)
  return getRepo().listBlocked(me.id)
}

// The blocked person is never told (spec 2026-12-22 6.10): no notice, and nothing they read changes.
export async function setBlocked(viewerId: string | null, userId: string, on: boolean): Promise<void> {
  const repo = getRepo()
  const me = await requireUser(viewerId)
  if (on && userId === me.id) throw new AppError('VALIDATION_ERROR', 400, 'Bạn không thể tự chặn mình')
  // Lifting a block needs no such check: the row went with the account.
  if (on && !(await repo.findUser(userId))) throw notFound('Không tìm thấy người dùng')
  await repo.setBlocked(me.id, userId, on, nowIso())
}
