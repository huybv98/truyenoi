import { AppError } from '@truyenoi/api/errors'
import type { CommentRow, Repo } from '@/server/repo'
import { st } from './state'

const MAX_BLOCKED = 500

export const hasBlocked = (byId: string | null, userId: string) => st().blocks.some((b) => b.userId === byId && b.blockedId === userId)

// The story's comments as this viewer sees them: none by people they blocked, and no replies under a blocked root.
export function commentsSeenBy(storyId: string, viewerId: string | null): CommentRow[] {
  const rows = st().comments.filter((c) => c.storyId === storyId && !hasBlocked(viewerId, c.user.id))
  const roots = new Set(rows.filter((c) => c.parentId === null).map((c) => c.id))
  return rows.filter((c) => c.parentId === null || roots.has(c.parentId))
}

export const blockMethods: Pick<Repo, 'setBlocked' | 'listBlocked' | 'isBlocked'> = {
  async setBlocked(userId, blockedId, on, now) {
    if (!on) {
      st().blocks = st().blocks.filter((b) => !(b.userId === userId && b.blockedId === blockedId))
      return
    }
    if (hasBlocked(userId, blockedId)) return
    if (st().blocks.filter((b) => b.userId === userId).length >= MAX_BLOCKED) throw new AppError('CONFLICT', 409, `Bạn đã chặn tối đa ${MAX_BLOCKED} người`)
    // Postgres rejects an account deleted meanwhile (foreign key).
    if (!st().users.some((u) => u.id === blockedId)) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy người dùng')
    st().blocks.push({ userId, blockedId, createdAt: new Date(now).toISOString() })
  },
  async listBlocked(userId) {
    return st().blocks.filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.blockedId.localeCompare(b.blockedId))
      .flatMap((b) => {
        const u = st().users.find((x) => x.id === b.blockedId)
        return u ? [{ id: u.id, name: u.name, avatarUrl: st().avatars.get(u.id) ?? null, blockedAt: b.createdAt }] : []
      })
  },
  async isBlocked(userId, byId) { return hasBlocked(byId, userId) },
}
