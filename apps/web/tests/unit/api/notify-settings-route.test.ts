import { GET, PUT } from '@/app/api/v1/me/notify-settings/route'
import type { Me } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'

const env = vi.hoisted((): { smtp?: { url: string; from: string }; expoAccessToken?: string } => ({}))
vi.mock('@/server/env', () => ({ serverEnv: () => env }))
const ME: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }
vi.mock('@/server/session', () => ({ getViewer: async () => ME }))

const put = () => PUT(new Request('http://x/api/v1/me/notify-settings', { method: 'PUT', body: JSON.stringify({ kinds: ['reply'] }) }))

beforeEach(() => {
  vi.stubEnv('MOCK', '0')
  vi.spyOn(getRepo(), 'getNotifySettings').mockResolvedValue({ mutedKinds: [], digestAt: null, emailVerified: true })
  vi.spyOn(getRepo(), 'saveNotifySettings').mockResolvedValue()
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); delete env.smtp; delete env.expoAccessToken })

it('máy chủ chưa cấu hình gửi thư: emailAvailable là false ở cả hai', async () => {
  expect(await (await GET()).json()).toMatchObject({ emailAvailable: false })
  expect(await (await put()).json()).toMatchObject({ emailAvailable: false })
})
it('đã cấu hình gửi thư: emailAvailable là true ở cả hai, không lộ cấu hình', async () => {
  env.smtp = { url: 'smtp://bi-mat', from: 'x@example.com' }
  for (const res of [await GET(), await put()]) expect(await res.json()).toEqual({ kinds: ['new_chapter', 'reply', 'system'], emailDigest: false, emailVerified: true, emailAvailable: true, appPushAvailable: false })
})
it('có khóa Expo: appPushAvailable là true ở cả hai; chế độ giả luôn là false', async () => {
  env.expoAccessToken = 'bi-mat'
  for (const res of [await GET(), await put()]) expect(await res.json()).toEqual({ kinds: ['new_chapter', 'reply', 'system'], emailDigest: false, emailVerified: true, emailAvailable: false, appPushAvailable: true })
  vi.stubEnv('MOCK', '1')
  expect(await (await GET()).json()).toMatchObject({ appPushAvailable: false })
})
