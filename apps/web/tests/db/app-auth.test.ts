import { eq, like } from 'drizzle-orm'
import { getAuth } from '@/server/auth'
import { db } from '@/server/db/client'
import { rateLimit, user, verification } from '@/server/db/schema'
import * as mail from '@/server/mail'

// Better Auth switches its Origin and callbackURL checks off under NODE_ENV=test or TEST, and reads both once when
// it is imported, so they have to change before the imports above run.
vi.hoisted(() => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('TEST', '')
  vi.stubEnv('GOOGLE_CLIENT_ID', 'fake-client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'fake-client-secret')
})

// Better Auth writes on its own connections (the per-test transaction does not cover them), so rows are removed here.
const SITE = 'http://localhost:3000'
const EMAIL = `app-${crypto.randomUUID()}@example.com`
const PASSWORD = 'matkhau-app-1'
// Production turns the rate limiter on; a documentation-range address per request stays under it and marks our rows.
const IPS = '203.0.113.'
let requests = 0

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  getAuth().handler(new Request(`${SITE}/api/auth${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `${IPS}${++requests}`, ...headers },
    body: JSON.stringify(body),
  }))
// iOS can keep a cookie from an earlier run, and a cookie is what makes Better Auth require an origin.
const fromApp = (cookie = 'cu=1') => ({ 'expo-origin': 'truyenoi://', cookie })
const signIn = (headers: Record<string, string>) => post('/sign-in/email', { email: EMAIL, password: PASSWORD }, headers)
const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
const code = async (r: Response) => ({ status: r.status, code: ((await r.json()) as { code?: string }).code })

beforeAll(async () => {
  // The plugin trusts exp:// (Expo Go) in development; run it that way to prove we do not.
  vi.stubEnv('NODE_ENV', 'development')
  expect((await post('/sign-up/email', { name: 'Người Dùng App', email: EMAIL, password: PASSWORD }, { origin: SITE })).status).toBe(200)
})

afterAll(async () => {
  const [u] = await db().select({ id: user.id }).from(user).where(eq(user.email, EMAIL))
  if (u) await db().delete(verification).where(eq(verification.value, u.id)) // unused reset tokens
  await db().delete(user).where(eq(user.email, EMAIL)) // cascades to session and account
  await db().delete(verification).where(like(verification.value, '%truyenoi://%'))
  await db().delete(rateLimit).where(like(rateLimit.key, `${IPS}%`))
  vi.unstubAllEnvs()
})

it('đăng nhập với expo-origin truyenoi://: 200 và có cookie phiên', async () => {
  const r = await signIn(fromApp())
  expect(r.status).toBe(200)
  expect(cookiesOf(r)).toContain('better-auth.session_token=')
})

it('expo-origin của scheme lạ (evil://) khi có cookie: 403', async () => {
  expect(await code(await signIn({ ...fromApp(), 'expo-origin': 'evil://' }))).toEqual({ status: 403, code: 'INVALID_ORIGIN' })
})

it('getSession với cookie đó trả đúng người', async () => {
  const cookie = cookiesOf(await signIn(fromApp()))
  expect((await getAuth().api.getSession({ headers: new Headers({ cookie }) }))?.user.email).toBe(EMAIL)
})

it('đăng nhập Google từ app: callbackURL truyenoi:// được nhận, evil:// và exp:// bị từ chối', async () => {
  const google = (callbackURL: string) => post('/sign-in/social', { provider: 'google', callbackURL }, fromApp())
  const ok = await google('truyenoi://')
  expect(ok.status).toBe(200)
  expect(new URL(((await ok.json()) as { url: string }).url).host).toBe('accounts.google.com')
  for (const url of ['evil://', 'exp://192.168.1.2:8081'])
    expect(await code(await google(url)), url).toEqual({ status: 403, code: 'INVALID_CALLBACK_URL' })
})

// The proxy signs a state cookie for whoever opens the link, so an attacker's Google callback would sign them in.
it('endpoint trung gian của plugin Expo: 404, không đặt cookie state', async () => {
  const flow = await post('/sign-in/social', { provider: 'google', callbackURL: 'truyenoi://' }, fromApp())
  const { url } = (await flow.json()) as { url: string }
  const r = await getAuth().handler(new Request(`${SITE}/api/auth/expo-authorization-proxy?authorizationURL=${encodeURIComponent(url)}`, {
    headers: { 'x-forwarded-for': `${IPS}${++requests}` },
  }))
  expect({ status: r.status, cookies: r.headers.getSetCookie() }).toEqual({ status: 404, cookies: [] })
})

it('request của trang khác vẫn bị chặn như trước (Origin https://evil.com)', async () => {
  const refused = { status: 403, code: 'INVALID_ORIGIN' }
  expect(await code(await signIn({ origin: 'https://evil.com', cookie: 'cu=1' }))).toEqual(refused)
  // expo-origin must not replace an Origin the browser already sent.
  expect(await code(await signIn({ ...fromApp(), origin: 'https://evil.com' }))).toEqual(refused)
  // First login from another site, before any cookie exists.
  expect(await code(await signIn({ origin: 'https://evil.com', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' }))).toEqual(refused)
  expect((await signIn({ origin: SITE, cookie: 'cu=1' })).status).toBe(200)
})

// Any Android app can claim truyenoi://, and this endpoint needs no login: the mailed token must stay on the web.
it('thư đặt lại mật khẩu: redirectTo truyenoi:// bị bỏ, link luôn mở trang web', async () => {
  const sent = vi.spyOn(mail, 'sendMail').mockResolvedValue()
  try {
    expect((await post('/request-password-reset', { email: EMAIL, redirectTo: 'truyenoi://x' }, {})).status).toBe(200)
    expect(sent).toHaveBeenCalledOnce()
    const link = /https?:\/\/\S+/.exec(sent.mock.calls[0][0].text)![0]
    const follow = async (url: string) =>
      (await getAuth().handler(new Request(url, { headers: { 'x-forwarded-for': `${IPS}${++requests}` } }))).headers.get('location')
    const token = /\/reset-password\/([\w-]+)/.exec(link)![1]
    expect(await follow(link)).toBe(`${SITE}/dat-lai-mat-khau?token=${token}`)
    // A link that no longer works lands on the same page, which says so.
    expect(await follow(link.replace(token, 'het-han'))).toBe(`${SITE}/dat-lai-mat-khau?error=INVALID_TOKEN`)
  } finally {
    sent.mockRestore()
  }
})
