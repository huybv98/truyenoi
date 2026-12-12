// @vitest-environment node
import { getViewer } from '@/server/session'

const getSession = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: 'x=1' }), cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/server/auth', () => ({ getAuth: () => ({ api: { getSession } }) }))
vi.mock('@/server/repo', () => ({
  isMockMode: () => false,
  getRepo: () => ({ findUser: async (id: string) => ({ id, name: 'Bạn Đọc', email: 'a@b.c', role: 'reader' }) }),
}))

// A Server Component cannot set cookies: if it refreshed the session in the DB, the browser's own
// get-session call would see a fresh session and never resend the cookie, which then expires after 7 days.
it('backendViewer đọc phiên mà không gia hạn (disableRefresh)', async () => {
  getSession.mockResolvedValue({ user: { id: 'u9', image: null }, session: {} })
  expect(await getViewer()).toMatchObject({ id: 'u9', role: 'reader' })
  expect(getSession).toHaveBeenCalledWith(expect.objectContaining({ query: { disableRefresh: true } }))
})
