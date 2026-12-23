import { DELETE, PUT } from '@/app/api/v1/me/push/route'
import type { Me } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'

let viewer: Me | null = null
let sessionId: string | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => viewer, viewerSessionId: async () => sessionId }))

const ME: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }
const endpoint = 'https://web.push.apple.com/x'
const keys = { p256dh: Buffer.alloc(65, 7).toString('base64url'), auth: Buffer.alloc(16, 7).toString('base64url') }
const req = (method: string, body: unknown) => new Request('http://x/api/v1/me/push', { method, body: JSON.stringify(body) })

beforeEach(() => { viewer = ME; sessionId = 's1' })
afterEach(() => { vi.restoreAllMocks() })

it('khách: 401 cả hai', async () => {
  viewer = null
  expect((await PUT(req('PUT', {}))).status).toBe(401)
  expect((await DELETE(req('DELETE', {}))).status).toBe(401)
})
it('PUT lưu thiết bị với người và phiên hiện tại', async () => {
  const save = vi.spyOn(getRepo(), 'savePushSubscription')
  expect((await PUT(req('PUT', { endpoint, keys }))).status).toBe(204)
  expect(save).toHaveBeenCalledExactlyOnceWith({ endpoint, ...keys, userId: 'u1', sessionId: 's1', now: expect.any(String) })
})
it('địa chỉ lạ: 400, không lưu', async () => {
  const save = vi.spyOn(getRepo(), 'savePushSubscription')
  expect((await PUT(req('PUT', { endpoint: 'https://169.254.169.254/x', keys }))).status).toBe(400)
  expect(save).not.toHaveBeenCalled()
})
it('DELETE xóa theo endpoint', async () => {
  const del = vi.spyOn(getRepo(), 'deletePushSubscription')
  expect((await DELETE(req('DELETE', { endpoint }))).status).toBe(204)
  expect(del).toHaveBeenCalledExactlyOnceWith(endpoint)
})
