// First, so that its cleanup unmounts the screens before the one below signs out.
import '@testing-library/react-native'
import type { HomeFeed, Me, NotifySettings, StorySummary } from '@truyenoi/api/types'
import * as SecureStore from 'expo-secure-store'
import { RENEWED_KEY, signOut } from '@/api/auth'
import { kv } from '@/api/storage'

// A small stand-in for the web server, behind the global fetch. The auth client, createApiFetch and React Query run for real.
type Req = { route: string; url: string; cookie: string | null; headers: Headers; credentials?: RequestCredentials; body?: { email?: string } }
type Answer = Response | Promise<Response>

const person = (id: string, name: string): Me => ({ id, name, email: `${id}@example.com`, avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null })
export const AN = person('minhan', 'Minh An')
export const BINH = person('binh', 'Bình')

/** What the home screen asks for, unless a test answers itself: nothing to read, nothing new. */
export const FEED: HomeFeed = { hero: [], editorPicks: [], updated: [], recentComments: [], newNovels: [], newComics: [], newAudio: [], continueReading: [] }
export const notices = (unreadCount: number) => ({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false, unreadCount })

/** Everything is received and mail can be sent, but the daily one is off. */
export const SETTINGS: NotifySettings = { kinds: ['new_chapter', 'reply', 'system'], emailDigest: false, emailVerified: true, emailAvailable: true, appPushAvailable: false }

/** Story number `n` of a list. */
export const story = (n: number, own: Partial<StorySummary> = {}): StorySummary => ({
  id: `s${n}`, slug: `truyen-${n}`, title: `Truyện ${n}`, type: 'text', status: 'ongoing', coverUrl: `/bia-${n}.webp`, author: { id: 'a1', name: 'Lăng Vân' },
  genres: [{ slug: 'tien-hiep', name: 'Tiên hiệp' }], chapterCount: 10, views: 1000, followers: 5, rating: 4.5, ratingCount: 3, hasAudio: false, translated: false,
  editorPick: false, adult: false, summary: `Tóm tắt ${n}`, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...own,
})
export const stories = (count: number, from = 1): StorySummary[] => Array.from({ length: count }, (_, i) => story(from + i))
/** Answers with the page of `all` that the request asks for, as the server does. */
export const pageOf = (all: object[]) => ({ url }: { url: string }): Response => {
  const asked = new URL(url).searchParams
  const [page, pageSize] = [Number(asked.get('page') ?? 1), Number(asked.get('pageSize') ?? 20)]
  return json({ items: all.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: all.length, hasMore: page * pageSize < all.length })
}

export const requests: Req[] = []
const routes = new Map<string, (req: Req) => Answer>()

const COOKIE = 'better-auth.session_token'
const WEEK = 7 * 24 * 3600
/** The answer of a sign-in or a renewal: `token` becomes the session cookie. */
export const session = (token: string, body: unknown = { ok: true }): Response =>
  json(body, 200, { 'set-cookie': `${COOKIE}=${token}; Max-Age=${WEEK}; Path=/; HttpOnly; SameSite=Lax` })
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
export const unauthenticated = (): Response => json({ error: { code: 'UNAUTHENTICATED', message: 'Cần đăng nhập' } }, 401)

/** Tokens are `<account id>` or `<account id>-<anything>`. */
const owner = (cookie: string | null) => [AN, BINH].find((me) => cookie?.startsWith(`${COOKIE}=${me.id}`))

/** Replaces one answer, e.g. `on('GET /api/v1/me', () => json({}, 500))`. */
export const on = (route: string, answer: (req: Req) => Answer): void => void routes.set(route, answer)
export const offline = (): void => void jest.mocked(fetch).mockRejectedValue(new TypeError('Network request failed'))
export const count = (route: string): number => requests.filter((r) => r.route === route).length

/** Calls that would extend a session. Signing out makes the auth client ask once more, without a cookie. */
export const renewals = (): number => requests.filter((r) => r.route === 'GET /api/auth/get-session' && r.cookie).length

/** Holds the answer to a route until the test gives it. */
export function hold(route: string) {
  let answer!: (res: Response) => void
  const promise = new Promise<Response>((resolve) => { answer = resolve })
  on(route, async () => (await promise).clone())
  return answer
}

/** Puts a session on the phone, as left by an earlier run of the app. */
export const stored = (token: string): Promise<void> =>
  SecureStore.setItemAsync('truyenoi_cookie', JSON.stringify({ [COOKIE]: { value: token, expires: new Date(Date.now() + WEEK * 1000).toISOString() } }))
export const storedCookie = (): Promise<string | null> => SecureStore.getItemAsync('truyenoi_cookie')

export function online(): void {
  jest.mocked(fetch).mockImplementation(async (input, init) => {
    const url = new URL(String(input))
    const headers = new Headers(init?.headers)
    const req: Req = {
      route: `${init?.method ?? 'GET'} ${url.pathname}`, url: url.href, cookie: headers.get('cookie'), headers, credentials: init?.credentials,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    requests.push(req)
    const answer = routes.get(req.route)
    if (!answer) throw new Error(`the test server has no ${req.route}`)
    return answer(req)
  })
}

beforeEach(() => {
  requests.length = 0
  routes.clear()
  on('POST /api/auth/sign-in/email', ({ body }) => session(body?.email?.split('@')[0] ?? ''))
  on('POST /api/auth/sign-up/email', ({ body }) => session(body?.email?.split('@')[0] ?? ''))
  on('POST /api/auth/sign-out', () => json({ success: true }, 200, { 'set-cookie': `${COOKIE}=; Max-Age=0; Path=/` }))
  on('GET /api/auth/get-session', ({ cookie }) => { const user = owner(cookie); return json(user ? { user, session: { id: cookie } } : null) })
  on('GET /api/v1/me', ({ cookie }) => { const me = owner(cookie); return me ? json(me) : unauthenticated() })
  on('GET /api/v1/home', () => json(FEED))
  on('GET /api/v1/genres', () => json([{ slug: 'tien-hiep', name: 'Tiên hiệp' }]))
  on('GET /api/v1/me/notifications', () => json(notices(0)))
  on('GET /api/v1/me/notify-settings', () => json(SETTINGS))
  on('GET /api/v1/stories', pageOf([]))
  on('GET /api/v1/authors', () => json([]))
  online()
})

// The session lives in the module, so the next test must not find this one's.
afterEach(async () => {
  online()
  await signOut()
  kv.remove(RENEWED_KEY)
  jest.clearAllMocks()
})
