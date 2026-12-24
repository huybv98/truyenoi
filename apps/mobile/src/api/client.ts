import { ApiClientError, createApiFetch, type apiFetch } from '@truyenoi/api/client'
import { currentSession, endSession } from './auth'
import { API_URL } from './url'

/**
 * The web's `apiFetch` with the session of the moment it is called. If that session ends before the answer comes, the call
 * fails and touches nothing. Work that waits before calling (a timer, a queue) must be dropped in `onSignOut`.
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
  const answer = await send(path, schema, init)
  if (session !== currentSession()) throw new ApiClientError(401, 'SESSION_ENDED', 'Phiên đăng nhập đã kết thúc')
  return answer
}
