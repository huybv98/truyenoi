import { ApiClientError, createApiFetch, type apiFetch } from '@truyenoi/api/client'
import { TIMEOUT, currentSession, endSession, type AuthSession } from './auth'
import { API_URL } from './url'

/** For work that waits before it calls `api`: ends it when the session it began in is over, so that nothing goes out as the next person. */
export function assertCurrent(session: AuthSession): void {
  if (session !== currentSession()) throw new ApiClientError(401, 'SESSION_ENDED', 'Phiên đăng nhập đã kết thúc')
}

/**
 * The web's `apiFetch` with the session of the moment it is called. If that session ends before the answer comes, the call
 * fails and touches nothing. Work that waits before calling (a timer, a queue) must be dropped in `onSignOut`.
 * A server that stays silent fails with the code TIMEOUT; `signal` can only end a call sooner.
 */
export const api: typeof apiFetch = async (path, schema, init) => {
  const session = currentSession()
  const send = createApiFetch({
    baseUrl: API_URL,
    credentials: 'omit',
    headers: async (): Promise<Record<string, string>> => {
      const cookie = await session.client.getCookie()
      return cookie ? { cookie } : {}
    },
    onUnauthenticated: () => endSession(session),
  })
  const limit = AbortSignal.timeout(TIMEOUT)
  const signal = init?.signal ? AbortSignal.any([init.signal, limit]) : limit
  const answer = await send(path, schema, { ...init, signal }).catch((error: unknown) => {
    throw limit.aborted ? new ApiClientError(0, 'TIMEOUT', 'Không kết nối được máy chủ') : error
  })
  assertCurrent(session)
  return answer
}

/** The call failed because its session is over. The sign-in screen has taken the place of the screen that asked: no message on top of it. */
export const sessionOver = (error: Error): boolean => error instanceof ApiClientError && error.status === 401
