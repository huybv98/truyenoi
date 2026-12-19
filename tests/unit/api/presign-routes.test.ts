// @vitest-environment node
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { resetMockState } from '@/server/mock/repo'
import { storageUsage } from '@/server/services/usage'
import { queryStories } from '@/server/services/stories'

let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))
const blocked = vi.hoisted(() => vi.fn())
vi.mock('@/server/services/usage', async (orig) => {
  const m = await orig<typeof import('@/server/services/usage')>()
  blocked.mockImplementation(m.storageUsage)
  return { ...m, storageUsage: blocked }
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
  blocked.mockResolvedValueOnce({ ...(await storageUsage()), blocked: ['cover'] })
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
it('presign avatar: độc giả xin được, không cần truyện, tối đa 100KB; loại khác độc giả vẫn 403', async () => {
  cookie = 'reader'
  const ok = await presign(req('POST', { kind: 'avatar', contentType: 'image/webp', sizeBytes: 50_000, storyId: 'kiem-tam-id' }))
  expect(ok.status).toBe(200)
  expect((await ok.json()).key).toMatch(/^avatar\/[\w-]+\.webp$/)
  expect((await presign(req('POST', { kind: 'avatar', contentType: 'image/webp', sizeBytes: 100 * 1024 + 1 }))).status).toBe(413)
  expect((await presign(presignBody())).status).toBe(403)
})
