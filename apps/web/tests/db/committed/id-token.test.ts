import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { eq, like } from 'drizzle-orm'
import { DELETE as deleteMe } from '@/app/api/v1/me/route'
import { getAuth } from '@/server/auth'
import { LINK_BLOCKED_MESSAGE } from '@/server/auth-policy'
import { db } from '@/server/db/client'
import { account, rateLimit, rateLimits, user, verification } from '@/server/db/schema'

const WEB_ID = 'web-client-id'
const BUNDLE_ID = 'com.truyenoi.app'
// As in app-auth.test.ts: Better Auth drops its checks under NODE_ENV=test and reads it once, at import.
await vi.hoisted(async () => {
  const { generateKeyPairSync } = await import('node:crypto')
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('TEST', '')
  vi.stubEnv('GOOGLE_CLIENT_ID', 'web-client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'fake-client-secret')
  vi.stubEnv('APPLE_CLIENT_ID', 'com.truyenoi.web')
  vi.stubEnv('APPLE_BUNDLE_ID', 'com.truyenoi.app')
  vi.stubEnv('APPLE_TEAM_ID', 'TEAM123456')
  vi.stubEnv('APPLE_KEY_ID', 'KEY1234567')
  vi.stubEnv('APPLE_PRIVATE_KEY', generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString())
})
let cookieHeader = ''
vi.mock('next/headers', () => ({
  headers: async () => new Headers(cookieHeader ? { cookie: cookieHeader } : {}),
  cookies: async () => ({ get: () => undefined }),
}))

const SITE = 'http://localhost:3000'
const IPS = '203.0.113.'
let requests = 0
const PASSWORD = 'matkhau-app-1'

const rsa = () => generateKeyPairSync('rsa', { modulusLength: 2048 })
const provider = rsa()
const stranger = rsa()
type Provider = 'apple' | 'google'
const ISSUER = { apple: 'https://appleid.apple.com', google: 'https://accounts.google.com' }
const AUDIENCE = { apple: BUNDLE_ID, google: WEB_ID }
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
const now = () => Math.floor(Date.now() / 1000)

function idToken(p: Provider, claims: Record<string, unknown>, key = provider.privateKey): string {
  const body = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({
    iss: ISSUER[p], aud: AUDIENCE[p], iat: now(), exp: now() + 600, email_verified: true, ...(p === 'google' && { name: 'Người Google' }), ...claims,
  })}`
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`
}

const APPLE_TOKEN = 'https://appleid.apple.com/auth/token'
const APPLE_REVOKE = 'https://appleid.apple.com/auth/revoke'
const KEYS = ['https://appleid.apple.com/auth/keys', 'https://www.googleapis.com/oauth2/v3/certs']
let toApple: { url: string; body: URLSearchParams }[] = []
let appleAnswers: () => Response | Promise<Response>
// Nothing real is called: any address not listed here fails the request.
vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input)
  if (KEYS.includes(url)) return Response.json({ keys: [{ ...provider.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] })
  if (url !== APPLE_TOKEN && url !== APPLE_REVOKE) throw new Error(`unexpected request to ${url}`)
  toApple.push({ url, body: new URLSearchParams(String(init?.body)) })
  return appleAnswers()
})

// The Expo client sends an idToken sign-in without a cookie and without expo-origin.
const post = (path: string, body: unknown) =>
  getAuth().handler(new Request(`${SITE}/api/auth${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `${IPS}${++requests}` }, body: JSON.stringify(body),
  }))
const signIn = (p: Provider, token: string, more: Record<string, unknown> = {}) => post('/sign-in/social', { provider: p, idToken: { token, ...more } })
const answer = async (r: Response) => ({ status: r.status, ...((await r.json()) as { code?: string; message?: string }) })
const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
const newEmail = () => `idt-${crypto.randomUUID()}@example.com`
const userOf = async (email: string) => (await db().select().from(user).where(eq(user.email, email)))[0]
const providersOf = async (userId: string) => (await db().select({ p: account.providerId }).from(account).where(eq(account.userId, userId))).map((a) => a.p).sort()
const signUp = async (email: string, emailVerified: boolean) => {
  expect((await post('/sign-up/email', { name: 'Người Thử', email, password: PASSWORD })).status).toBe(200)
  if (emailVerified) await db().update(user).set({ emailVerified }).where(eq(user.email, email))
  return (await userOf(email)).id
}

beforeEach(() => {
  toApple = []
  appleAnswers = () => Response.json({ access_token: 'at', refresh_token: 'rt-bi-mat' })
})
afterEach(async () => {
  cookieHeader = ''
  vi.restoreAllMocks()
  await db().delete(user).where(like(user.email, 'idt-%')) // cascades to session and account
  await db().delete(rateLimit).where(like(rateLimit.key, `${IPS}%`))
  await db().delete(rateLimits).where(like(rateLimits.key, 'delete-account:%'))
})
afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe.each<Provider>(['apple', 'google'])('idToken %s', (p) => {
  it('hợp lệ: tạo tài khoản, trả cookie phiên; lần sau vào đúng tài khoản đó', async () => {
    const email = newEmail()
    const r = await signIn(p, idToken(p, { sub: email, email }))
    expect(r.status).toBe(200)
    const u = await userOf(email)
    expect(u).toMatchObject({ emailVerified: true, role: 'reader' })
    expect((await getAuth().api.getSession({ headers: new Headers({ cookie: cookiesOf(r) }) }))?.user.id).toBe(u.id)
    expect((await signIn(p, idToken(p, { sub: email, email }))).status).toBe(200)
    expect(await providersOf(u.id)).toEqual([p])
  })

  it.each<[string, (email: string) => string]>([
    ['aud của app khác', (email) => idToken(p, { sub: email, email, aud: 'com.khac.app' })],
    ['iss lạ', (email) => idToken(p, { sub: email, email, iss: 'https://evil.example' })],
    ['chữ ký của khóa khác', (email) => idToken(p, { sub: email, email }, stranger.privateKey)],
    ['hết hạn', (email) => idToken(p, { sub: email, email, iat: now() - 900, exp: now() - 300 })],
  ])('%s: 401 INVALID_TOKEN, không tạo tài khoản', async (_, token) => {
    const email = newEmail()
    expect(await answer(await signIn(p, token(email)))).toMatchObject({ status: 401, code: 'INVALID_TOKEN' })
    expect(await userOf(email)).toBeUndefined()
  })

  it('nonce sai, hoặc token không có nonce mà app gửi nonce: 401', async () => {
    const email = newEmail()
    for (const claims of [{ nonce: 'khac' }, {}]) {
      expect(await answer(await signIn(p, idToken(p, { sub: email, email, ...claims }), { nonce: 'n-1' }))).toMatchObject({ status: 401, code: 'INVALID_TOKEN' })
    }
    expect(await userOf(email)).toBeUndefined()
    expect((await signIn(p, idToken(p, { sub: email, email, nonce: 'n-1' }), { nonce: 'n-1' })).status).toBe(200)
  })

  it('email trùng tài khoản mật khẩu chưa xác nhận: bị chặn kèm câu hướng dẫn, không nối', async () => {
    const email = newEmail()
    const id = await signUp(email, false)
    expect(await answer(await signIn(p, idToken(p, { sub: email, email })))).toEqual({ status: 401, code: 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL', message: LINK_BLOCKED_MESSAGE })
    expect(await providersOf(id)).toEqual(['credential'])
  })

  it('email trùng tài khoản đã xác nhận: vào đúng tài khoản đó; nhà cung cấp chưa xác minh email thì không', async () => {
    const email = newEmail()
    const id = await signUp(email, true)
    expect(await answer(await signIn(p, idToken(p, { sub: email, email, email_verified: false })))).toMatchObject({ code: 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL' })
    expect(await providersOf(id)).toEqual(['credential'])
    expect((await signIn(p, idToken(p, { sub: email, email }))).status).toBe(200)
    expect(await providersOf(id)).toEqual([p, 'credential'].sort())
  })
})

it('Apple: token mang sha256 của nonce, app gửi nonce gốc: được', async () => {
  const email = newEmail()
  expect((await signIn('apple', idToken('apple', { sub: email, email, nonce: sha256('n-1') }), { nonce: 'n-1' })).status).toBe(200)
})

it('Apple: aud là APPLE_CLIENT_ID (web) cũng bị từ chối', async () => {
  const email = newEmail()
  expect((await signIn('apple', idToken('apple', { sub: email, email, aud: 'com.truyenoi.web' }))).status).toBe(401)
})

it('Apple: email ẩn là tài khoản mới; tên gửi kèm được lưu ở lần đầu và không bị ghi đè', async () => {
  const email = `idt-${crypto.randomUUID()}@privaterelay.appleid.com`
  const claims = { sub: email, email, is_private_email: 'true', email_verified: 'true' }
  expect((await signIn('apple', idToken('apple', claims), { user: { name: { firstName: 'Lê Thị Hoa' } } })).status).toBe(200)
  expect((await signIn('apple', idToken('apple', claims))).status).toBe(200)
  expect(await userOf(email)).toMatchObject({ name: 'Lê Thị Hoa', emailVerified: true })
})

it('Apple không gửi tên (đã từng đăng nhập): vẫn có tên hiển thị; tên quá dài bị cắt', async () => {
  const [a, b] = [newEmail(), newEmail()]
  await signIn('apple', idToken('apple', { sub: a, email: a }))
  expect((await userOf(a)).name).toBe('Bạn đọc')
  await signIn('apple', idToken('apple', { sub: b, email: b }), { user: { name: { firstName: 'x'.repeat(80) } } })
  expect((await userOf(b)).name).toBe('x'.repeat(50))
})

it('Apple qua trình duyệt không mở được: web không có nút Apple', async () => {
  const r = await post('/sign-in/social', { provider: 'apple', callbackURL: '/idt-web' })
  await db().delete(verification).where(like(verification.value, '%/idt-web%'))
  expect(r.status).toBe(500)
  expect(r.headers.get('location')).toBeNull()
})

describe('xóa tài khoản có Apple', () => {
  async function appleUser() {
    const email = newEmail()
    cookieHeader = cookiesOf(await signIn('apple', idToken('apple', { sub: email, email })))
    return email
  }
  const remove = (email: string, appleCode?: string) =>
    deleteMe(new Request(`${SITE}/api/v1/me`, { method: 'DELETE', body: JSON.stringify({ confirmEmail: email, appleCode }) }))

  it('app biết tài khoản có Apple qua list-accounts', async () => {
    await appleUser()
    const r = await getAuth().handler(new Request(`${SITE}/api/auth/list-accounts`, { headers: { cookie: cookieHeader, 'x-forwarded-for': `${IPS}${++requests}` } }))
    expect(((await r.json()) as { providerId: string }[]).map((a) => a.providerId)).toEqual(['apple'])
  })

  it('đổi mã lấy refresh token rồi thu hồi; đăng nhập lại là tài khoản mới', async () => {
    const email = await appleUser()
    const { id } = await userOf(email)
    expect((await remove(email, 'ma-1')).status).toBe(204)
    expect(toApple.map((c) => c.url)).toEqual([APPLE_TOKEN, APPLE_REVOKE])
    expect(Object.fromEntries(toApple[0].body)).toMatchObject({ client_id: BUNDLE_ID, code: 'ma-1', grant_type: 'authorization_code' })
    expect(Object.fromEntries(toApple[1].body)).toMatchObject({ client_id: BUNDLE_ID, token: 'rt-bi-mat', token_type_hint: 'refresh_token' })
    expect(await getAuth().api.getSession({ headers: new Headers({ cookie: cookieHeader }) })).toBeNull()
    await signIn('apple', idToken('apple', { sub: email, email }))
    expect((await userOf(email)).id).not.toBe(id)
  })

  it('Apple từ chối hoặc không nối được: vẫn xóa, có dòng log không chứa mã', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const broken of [() => Response.json({ error: 'invalid_grant' }, { status: 400 }), () => Promise.reject(new Error('ma-2 rt-bi-mat'))]) {
      log.mockClear()
      appleAnswers = broken
      const email = await appleUser()
      expect((await remove(email, 'ma-2')).status).toBe(204)
      expect(await userOf(email)).toBeUndefined()
      expect(log).toHaveBeenCalledOnce()
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/ma-2|bi-mat/)
    }
  })

  it('không gửi mã, hoặc email xác nhận sai: không gọi Apple', async () => {
    const email = await appleUser()
    expect((await remove('sai@example.com', 'ma-3')).status).toBe(400)
    expect((await remove(email)).status).toBe(204)
    expect(toApple).toEqual([])
    expect(await userOf(email)).toBeUndefined()
  })
})
