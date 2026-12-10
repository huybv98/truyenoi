// @vitest-environment node
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { DELETE as deleteStoryRoute } from '@/app/api/v1/admin/stories/[id]/route'
import { resetMockState } from '@/server/mock/repo'

let role: 'reader' | 'author' | 'admin' = 'author'
vi.mock('@/server/session', () => ({
  getViewer: async () => ({ id: role === 'admin' ? 'u-khac' : 'u1', name: 'x', email: 'x@x', avatarUrl: null, role }),
}))

beforeEach(() => { resetMockState(); role = 'author' })
const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })

it('presign trả URL giả', async () => {
  const r = await presign(post({ kind: 'cover', contentType: 'image/webp', sizeBytes: 1000 }))
  expect(r.status).toBe(200)
  const j = await r.json()
  expect(j.uploadUrl).toBe(`/api/v1/mock-upload/${j.key}`)
})
it('presign từ chối audio 31MB (400)', async () => {
  expect((await presign(post({ kind: 'audio', contentType: 'audio/mpeg', sizeBytes: 31 * 1024 ** 2 }))).status).toBe(400)
})
it('route admin trả 403 cho tác giả', async () => {
  expect((await deleteStoryRoute(new Request('http://x', { method: 'DELETE' }), { params: Promise.resolve({ id: 's1' }) })).status).toBe(403)
})
