// @vitest-environment node
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto'
import { appleClientSecret, revokeApple } from '@/server/apple'

const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const env = vi.hoisted((): { apple?: Record<string, string> } => ({}))
vi.mock('@/server/env', () => ({ serverEnv: () => env }))
const post = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', post)
let log: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  env.apple = { clientId: 'web', teamId: 'TEAM123456', keyId: 'KEY1234567', bundleId: 'com.truyenoi.app', privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString() }
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { post.mockReset(); vi.restoreAllMocks(); vi.useRealTimers() })
afterAll(() => { vi.unstubAllGlobals() })

it('client secret: JWT ES256 đúng khóa, đúng người gửi, hết hạn sau 5 phút', () => {
  const [head, body, sig] = appleClientSecret('com.truyenoi.app', new Date('2026-12-29T00:00:00Z')).split('.')
  const read = (s: string): unknown => JSON.parse(Buffer.from(s, 'base64url').toString())
  const iat = Date.parse('2026-12-29T00:00:00Z') / 1000
  expect(read(head)).toEqual({ alg: 'ES256', kid: 'KEY1234567' })
  expect(read(body)).toEqual({ iss: 'TEAM123456', iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: 'com.truyenoi.app' })
  expect(verify('sha256', Buffer.from(`${head}.${body}`), { key: createPublicKey(pair.publicKey.export({ type: 'spki', format: 'pem' })), dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))).toBe(true)
})

it('thu hồi xong: true, không log', async () => {
  post.mockResolvedValueOnce(Response.json({ refresh_token: 'rt' })).mockResolvedValueOnce(new Response(null, { status: 200 }))
  expect(await revokeApple('ma')).toBe(true)
  expect(log).not.toHaveBeenCalled()
})

it('bước thu hồi bị từ chối, phản hồi lạ, thiếu khóa Apple: false, log chỉ có bước, mã HTTP và mã lỗi', async () => {
  post.mockResolvedValueOnce(Response.json({ refresh_token: 'rt-bi-mat' })).mockResolvedValueOnce(Response.json({ error: 'invalid_client', error_description: 'rt-bi-mat' }, { status: 400 }))
  expect(await revokeApple('ma-bi-mat')).toBe(false)
  expect(log).toHaveBeenLastCalledWith('apple revoke failed', 'revoke', 400, 'invalid_client')
  post.mockResolvedValueOnce(Response.json({ error: 'bi-mat' }, { status: 400 }))
  expect(await revokeApple('ma-bi-mat')).toBe(false)
  expect(log).toHaveBeenLastCalledWith('apple revoke failed', 'token', 400, undefined)
  post.mockResolvedValueOnce(Response.json({}))
  expect(await revokeApple('ma-bi-mat')).toBe(false)
  delete env.apple
  expect(await revokeApple('ma-bi-mat')).toBe(false)
  expect(log).toHaveBeenCalledTimes(4)
  expect(JSON.stringify(log.mock.calls)).not.toContain('bi-mat')
})

// Real timers: AbortSignal.timeout does not follow the fake ones.
it('Apple không trả lời: thôi sau 5 giây tính cho cả hai bước', async () => {
  const hang = (_: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => { init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason as Error)) })
  post.mockImplementationOnce(async () => { await new Promise((r) => setTimeout(r, 2000)); return Response.json({ refresh_token: 'rt' }) }).mockImplementationOnce(hang)
  const start = Date.now()
  expect(await revokeApple('ma')).toBe(false)
  expect(Date.now() - start).toBeGreaterThan(4500)
  expect(Date.now() - start).toBeLessThan(6000)
  expect(log).toHaveBeenLastCalledWith('apple revoke failed', 'revoke', undefined, 'TimeoutError')
}, 10_000)
