import { sameEmail } from '@truyenoi/api/account'
import type { Me } from '@truyenoi/api/types'
import { ADMIN_KEPT_MESSAGE } from '@/server/auth-policy'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { invalid, requireSession, requireUser } from './shared'

export const countOwnStories = async (userId: string): Promise<number> => (await getRepo().listStoriesByOwner(userId)).length

// Deletes the signed-in user's own account for good; their sessions go with it. The email is asked of Google-only accounts too.
export async function deleteAccount(viewer: Me | null, input: { confirmEmail: string }): Promise<void> {
  const me = requireSession(viewer)
  const user = await requireUser(me.id)
  // The stored role decides (the Repo checks it again as it deletes); the session's is checked too because in mock mode the role
  // lives in the cookie.
  if (user.role === 'admin' || me.role === 'admin') {
    throw new AppError('CONFLICT', 409, ADMIN_KEPT_MESSAGE)
  }
  if (!sameEmail(input.confirmEmail, user.email)) throw invalid({ confirmEmail: 'Email không khớp với tài khoản' })
  // Another request deleted it first.
  if (!(await getRepo().deleteAccount(user.id))) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
}
