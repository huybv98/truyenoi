// @vitest-environment node
import { withRoute } from '@/server/http'

vi.mock('@/server/env', () => ({ serverEnv: () => ({ siteUrl: 'http://localhost:3000/' }) }))
// The guest GET limit needs the database; it has its own tests (tests/unit/services/read-limit.test.ts, api/guest-limit.test.ts).
vi.mock('@/server/rate-limit', () => ({ limitGuestApi: async () => {} }))

const handler = vi.fn<(req: Request) => Promise<Response>>(async () => new Response(null, { status: 204 }))
const route = withRoute(handler)
const req = (method: string, origin?: string) => new Request('http://x/api/v1/me/follows/a', { method, headers: origin ? { origin } : {} })

beforeEach(() => handler.mockClear())
afterEach(() => vi.unstubAllEnvs())

it('MOCK=0: Origin lạ bị 403', async () => {
  vi.stubEnv('MOCK', '0')
  const r = await route(req('POST', 'https://evil.example'))
  expect(r.status).toBe(403)
  expect((await r.json()).error.code).toBe('FORBIDDEN')
  expect(handler).not.toHaveBeenCalled()
})
it('MOCK=0: không có Origin thì cho qua', async () => {
  vi.stubEnv('MOCK', '0')
  expect((await route(req('PUT'))).status).toBe(204)
  expect(handler).toHaveBeenCalledOnce()
})
it('MOCK=0: cùng Origin thì cho qua', async () => {
  vi.stubEnv('MOCK', '0')
  expect((await route(req('DELETE', 'http://localhost:3000'))).status).toBe(204)
  expect(handler).toHaveBeenCalledOnce()
})
it('MOCK=0: GET không bị kiểm', async () => {
  vi.stubEnv('MOCK', '0')
  expect((await route(req('GET', 'https://evil.example'))).status).toBe(204)
  expect((await route(req('HEAD', 'https://evil.example'))).status).toBe(204)
})
it('chế độ giả không kiểm Origin', async () => {
  vi.stubEnv('MOCK', undefined)
  expect((await route(req('POST', 'http://localhost:3100'))).status).toBe(204)
  expect(handler).toHaveBeenCalledOnce()
})
