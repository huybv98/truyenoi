import { DELETE, PUT } from '@/app/api/v1/me/push-devices/route'
import type { Me } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'

let viewer: Me | null = null
let sessionId: string | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => viewer, viewerSessionId: async () => sessionId }))

const ME: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }
const token = 'ExponentPushToken[abc-DEF_123456789012]'
const req = (method: string, body: unknown) => new Request('http://x/api/v1/me/push-devices', { method, body: JSON.stringify(body) })

beforeEach(() => { viewer = ME; sessionId = 's1' })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

it('khách: 401 cả hai, kể cả khi body hỏng', async () => {
  viewer = null
  expect((await PUT(req('PUT', {}))).status).toBe(401)
  expect((await DELETE(req('DELETE', {}))).status).toBe(401)
})
it('phiên vừa hết: 401, không lưu', async () => {
  sessionId = null
  const save = vi.spyOn(getRepo(), 'savePushDevice')
  expect((await PUT(req('PUT', { token, platform: 'ios' }))).status).toBe(401)
  expect(save).not.toHaveBeenCalled()
})
it('PUT lưu máy với người và phiên hiện tại', async () => {
  const save = vi.spyOn(getRepo(), 'savePushDevice')
  for (const t of [token, 'ExpoPushToken[0123456789]']) expect((await PUT(req('PUT', { token: t, platform: 'android' }))).status).toBe(204)
  expect(save.mock.calls).toEqual([token, 'ExpoPushToken[0123456789]'].map((t) => [{ token: t, platform: 'android', userId: 'u1', sessionId: 's1', now: expect.any(String) }]))
})
it.each([
  [{ token: 'ExponentPushToken[ngan]', platform: 'ios' }], [{ token: `ExponentPushToken[${'x'.repeat(65)}]`, platform: 'ios' }], [{ token: `x${token}`, platform: 'ios' }],
  [{ token: `${token}\n`, platform: 'ios' }], [{ token: 'abc-DEF_123456789012', platform: 'ios' }], [{ token, platform: 'web' }], [{ token }], [{ platform: 'ios' }],
])('sai dạng: 400, không lưu: %j', async (body) => {
  const save = vi.spyOn(getRepo(), 'savePushDevice')
  expect((await PUT(req('PUT', body))).status).toBe(400)
  expect(save).not.toHaveBeenCalled()
})
it('DELETE xóa theo token, sai dạng thì 400', async () => {
  const del = vi.spyOn(getRepo(), 'deletePushDevice')
  expect((await DELETE(req('DELETE', { token }))).status).toBe(204)
  expect((await DELETE(req('DELETE', { token: 'la' }))).status).toBe(400)
  expect(del).toHaveBeenCalledExactlyOnceWith(token)
})
it('giới hạn tốc độ chung thùng với web: 60 lần mỗi giờ', async () => {
  vi.stubEnv('MOCK', '0') // the mock is never throttled
  const hit = vi.spyOn(getRepo(), 'hitRateLimit').mockResolvedValue(61)
  const save = vi.spyOn(getRepo(), 'savePushDevice')
  expect((await PUT(req('PUT', { token, platform: 'ios' }))).status).toBe(429)
  expect(hit.mock.calls[0].slice(0, 2)).toEqual(['push:u1', 3600])
  expect(save).not.toHaveBeenCalled()
})
