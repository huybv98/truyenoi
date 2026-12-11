// @vitest-environment node
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { resetMockState } from '@/server/mock/repo'
import { getAdminOverview } from '@/server/services/admin'
import { queryStories } from '@/server/services/stories'

let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))
const blocked = vi.hoisted(() => vi.fn())
vi.mock('@/server/services/admin', async (orig) => {
  const m = await orig<typeof import('@/server/services/admin')>()
  blocked.mockImplementation(m.getAdminOverview)
  return { ...m, getAdminOverview: blocked }
})

beforeEach(() => { resetMockState(); cookie = undefined })
const req = (method: string, body?: unknown) => new Request('http://x', { method, body: body === undefined ? undefined : JSON.stringify(body) })

const presignBody = (extra: object = {}) => req('POST', { kind: 'cover', contentType: 'image/webp', sizeBytes: 10, ...extra })
it('presign: storyId của người khác 403, của mình 200, không có 404', async () => {
  cookie = 'author'
  const other = (await queryStories({ pageSize: 50 })).items.find((s) => s.id !== 'kiem-tam-id' && s.id !== 'hai-tac-id')!
  expect((await presign(presignBody({ storyId: other.id }))).status).toBe(403)
  expect((await presign(presignBody({ storyId: 'kiem-tam-id' }))).status).toBe(200)
  expect((await presign(presignBody({ storyId: 'khong-co' }))).status).toBe(404)
})
it('presign: loại đang bị chặn trả 503 UPLOAD_BLOCKED', async () => {
  cookie = 'author'
  const real = await getAdminOverview()
  blocked.mockResolvedValueOnce({ ...real, storage: { ...real.storage, blocked: ['cover'] } })
  const r = await presign(presignBody())
  expect(r.status).toBe(503)
  expect((await r.json()).error.code).toBe('UPLOAD_BLOCKED')
  expect((await presign(presignBody())).status).toBe(200)
})
it('presign: khóa đúng dạng từng loại', async () => {
  cookie = 'author'
  const key = async (kind: string, contentType: string) => (await (await presign(req('POST', { kind, contentType, sizeBytes: 10 }))).json()).key as string
  expect(await key('cover', 'image/webp')).toMatch(/^cover\/[\w-]+\.webp$/)
  expect(await key('page', 'image/webp')).toMatch(/^page\/[\w-]+\.webp$/)
  expect(await key('audio', 'audio/mpeg')).toMatch(/^audio\/[\w-]+\.mp3$/)
})
