import { sameEmail } from '@truyenoi/api/account'
import type { AuthProviders, Me } from '@truyenoi/api/types'
import { revokeApple } from '@/server/apple'
import { ADMIN_KEPT_MESSAGE } from '@/server/auth-policy'
import { serverEnv } from '@/server/env'
import { AppError } from '@/server/http'
import { getRepo, isMockMode } from '@/server/repo'
import { invalid, requireSession, requireUser } from './shared'

export const countOwnStories = async (userId: string): Promise<number> => (await getRepo().listStoriesByOwner(userId)).length

export function authProviders(): AuthProviders {
  if (isMockMode()) return { google: false, apple: false }
  const { google, apple } = serverEnv()
  return { google: !!google, apple: !!apple }
}

// Deletes the signed-in user's own account for good; their sessions go with it. The email is asked of accounts without a password too.
export async function deleteAccount(viewer: Me | null, input: { confirmEmail: string; appleCode?: string }): Promise<void> {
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
  // Last, so that Apple is told only of a deletion that happened and cannot stop one.
  if (input.appleCode && !isMockMode()) await revokeApple(input.appleCode)
}
