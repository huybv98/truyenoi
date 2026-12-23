import { z } from 'zod'
import { ApiClientError, createApiFetch } from '../src/client'

afterEach(() => vi.unstubAllGlobals())
const stub = (impl: () => Promise<Response>) => {
  const fetchMock = vi.fn<typeof fetch>(impl)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
const unauthenticated = async () => Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Cần đăng nhập' } }, { status: 401 })

it('createApiFetch ghép baseUrl và gửi headers của app', async () => {
  const fetchMock = stub(async () => Response.json({ ok: true }))
  const api = createApiFetch({ baseUrl: 'https://x.vn', headers: async () => ({ Cookie: 'phien=1', 'X-App': 'app' }), credentials: 'omit' })
  expect(await api('/api/v1/me', z.object({ ok: z.boolean() }), { method: 'PATCH', body: '{}', headers: { 'X-App': 'call' } })).toEqual({ ok: true })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('https://x.vn/api/v1/me')
  expect(init).toMatchObject({ method: 'PATCH', body: '{}', credentials: 'omit' })
  // A header given for one call wins over the app's.
  expect(Object.fromEntries(new Headers(init?.headers))).toEqual({ cookie: 'phien=1', 'content-type': 'application/json', 'x-app': 'call' })
})
it('401 gọi onUnauthenticated một lần rồi vẫn ném ApiClientError', async () => {
  stub(unauthenticated)
  const onUnauthenticated = vi.fn()
  const err = await createApiFetch({ onUnauthenticated })('/api/v1/me', z.unknown()).catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiClientError)
  expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', message: 'Cần đăng nhập' })
  expect(onUnauthenticated).toHaveBeenCalledTimes(1)
})
it('lỗi khác 401 không gọi onUnauthenticated', async () => {
  stub(async () => Response.json({ error: { code: 'FORBIDDEN', message: 'Không có quyền' } }, { status: 403 }))
  const onUnauthenticated = vi.fn()
  await expect(createApiFetch({ onUnauthenticated })('/api/v1/me', z.unknown())).rejects.toMatchObject({ status: 403 })
  expect(onUnauthenticated).not.toHaveBeenCalled()
})
it('mất mạng: ném NETWORK, không gọi onUnauthenticated', async () => {
  stub(async () => { throw new TypeError('fetch failed') })
  const onUnauthenticated = vi.fn()
  await expect(createApiFetch({ onUnauthenticated })('/api/v1/me', z.unknown())).rejects.toMatchObject({ status: 0, code: 'NETWORK' })
  expect(onUnauthenticated).not.toHaveBeenCalled()
})
