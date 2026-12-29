// @vitest-environment node
import { POST as hideRoute } from '@/app/api/v1/admin/reports/[kind]/[id]/hide/route'
import { GET as listReportsRoute } from '@/app/api/v1/admin/reports/route'
import { POST as reportStoryRoute } from '@/app/api/v1/stories/[slug]/report/route'
import { POST as reportUserRoute } from '@/app/api/v1/users/[id]/report/route'
import { resetMockState } from '@/server/mock/repo'

let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))
beforeEach(() => { resetMockState(); cookie = 'reader' })

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })
const story = (slug: string, body: unknown) => reportStoryRoute(post(body), { params: Promise.resolve({ slug }) })
const user = (id: string, body: unknown) => reportUserRoute(post(body), { params: Promise.resolve({ id }) })
const list = async (q = '') => (await listReportsRoute(new Request(`http://x/api/v1/admin/reports${q}`))).json() as Promise<{ items: { kind: string }[]; total: number }>

it('khách là 401, kể cả khi thân sai', async () => {
  cookie = undefined
  expect((await story('mua-ha-nam-ay', {})).status).toBe(401)
  expect((await user('u-hoang-long', {})).status).toBe(401)
})
it('gửi được là 204, gửi lại cũng 204; lý do của loại khác hay lý do lạ là 400', async () => {
  for (let i = 0; i < 2; i++) {
    expect((await story('mua-ha-nam-ay', { reason: 'sexual', note: 'Chương 2' })).status).toBe(204)
    expect((await user('u-hoang-long', { reason: 'harass' })).status).toBe(204)
  }
  expect((await story('mua-ha-nam-ay', { reason: 'harass' })).status).toBe(400)
  expect((await user('u-hoang-long', { reason: 'sexual' })).status).toBe(400)
  expect((await story('khong-co', { reason: 'spam' })).status).toBe(404)
  expect((await user('khong-co', { reason: 'spam' })).status).toBe(404)
  // Postgres fails on a NUL byte; no account id has one.
  expect((await user('u\u0000x', { reason: 'spam' })).status).toBe(404)
})
it('chính mình và truyện của chính mình: 403 kèm câu tiếng Việt', async () => {
  const own = await story('kiem-tam-van-dao', { reason: 'spam' })
  expect([own.status, (await own.json()).error.message]).toEqual([403, 'Bạn không thể báo cáo truyện của chính mình'])
  const self = await user('u1', { reason: 'spam' })
  expect([self.status, (await self.json()).error.message]).toEqual([403, 'Bạn không thể báo cáo chính mình'])
})
it('hàng đợi: loại mới chỉ tới người hỏi; không có gì về người báo; mod không gỡ được truyện', async () => {
  await story('mua-ha-nam-ay', { reason: 'sexual' })
  await user('u-hoang-long', { reason: 'harass' })
  cookie = 'mod'
  expect((await list()).items.map((r) => r.kind).sort()).toEqual(['comment', 'review'])
  const asked = await list('?kinds=story,user')
  expect(asked.items.map((r) => r.kind).sort()).toEqual(['story', 'user'])
  expect(JSON.stringify(asked)).not.toContain('"u1"')
  expect(JSON.stringify(asked)).not.toContain('Minh An')
  const hide = (kind: string, id: string) => hideRoute(post({}), { params: Promise.resolve({ kind, id }) })
  expect((await hide('story', 'mua-ha-id')).status).toBe(403)
  expect((await hide('user', 'u-hoang-long')).status).toBe(204)
  cookie = 'admin'
  expect((await hide('story', 'mua-ha-id')).status).toBe(204)
})
