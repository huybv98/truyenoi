// @vitest-environment node
import { getViewer } from '@/server/session'

const getSession = vi.hoisted(() => vi.fn())
const stored = vi.hoisted(() => ({ bannedAt: null as string | null }))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: 'x=1' }), cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/server/auth', () => ({ getAuth: () => ({ api: { getSession } }) }))
vi.mock('@/server/repo', () => ({
  isMockMode: () => false,
  getRepo: () => ({ findUser: async (id: string) => ({ id, name: 'Bạn Đọc', email: 'a@b.c', role: 'reader', ...stored }) }),
}))

// A Server Component cannot set cookies: if it refreshed the session in the DB, the browser's own
// get-session call would see a fresh session and never resend the cookie, which then expires after 7 days.
it('backendViewer đọc phiên mà không gia hạn (disableRefresh)', async () => {
  getSession.mockResolvedValue({ user: { id: 'u9', image: null }, session: {} })
  expect(await getViewer()).toMatchObject({ id: 'u9', role: 'reader' })
  expect(getSession).toHaveBeenCalledWith(expect.objectContaining({ query: { disableRefresh: true } }))
})

// Whatever left a session behind, a banned person is a guest from the next request on.
it('người bị khóa mà còn phiên: coi như khách', async () => {
  getSession.mockResolvedValue({ user: { id: 'u9', image: null }, session: {} })
  stored.bannedAt = '2026-12-29T00:00:00.000Z'
  expect(await getViewer()).toBeNull()
  stored.bannedAt = null
  expect(await getViewer()).toMatchObject({ id: 'u9' })
})
