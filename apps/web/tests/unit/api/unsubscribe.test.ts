import { POST } from '@/app/api/v1/email/unsubscribe/route'
import { getRepo } from '@/server/repo'
import { unsubscribeToken } from '@/server/unsubscribe'

const mode = vi.hoisted(() => ({ mock: false }))
vi.mock('@/server/env', () => ({ serverEnv: () => ({ betterAuthSecret: 'a'.repeat(32), siteUrl: 'https://truyenoi.vn' }) }))
vi.mock('@/server/repo', async (original) => ({ ...(await original<object>()), isMockMode: () => mode.mock }))

const post = (query: Record<string, string>, init: RequestInit = {}) =>
  POST(new Request(`https://truyenoi.vn/api/v1/email/unsubscribe?${new URLSearchParams(query)}`, { method: 'POST', ...init }))
const digestAt = async () => (await getRepo().getNotifySettings('u1'))!.digestAt
const good = () => ({ u: 'u1', t: unsubscribeToken('u1') })

beforeEach(async () => {
  mode.mock = false
  await getRepo().saveNotifySettings('u1', { mutedKinds: ['reply'], digestAt: '2026-12-22T00:00:00.000Z' })
})

it('đúng chữ ký: tắt email, không cần đăng nhập, giữ loại thông báo; gọi lại vẫn 204', async () => {
  expect((await post(good())).status).toBe(204)
  expect(await getRepo().getNotifySettings('u1')).toMatchObject({ digestAt: null, mutedKinds: ['reply'] })
  expect((await post(good())).status).toBe(204)
})
it('nút hủy một chạm của Gmail: thân form, không có Origin', async () => {
  const res = await post(good(), { headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' })
  expect(res.status).toBe(204)
  expect(await digestAt()).toBeNull()
})
it('sai chữ ký, chữ ký của người khác, thiếu tham số: 400, không đổi gì', async () => {
  for (const q of [{ u: 'u1', t: 'x' }, { u: 'u1', t: unsubscribeToken('u2') }, { u: 'u1' }, { t: 'x' }, {}] as Record<string, string>[]) {
    const res = await post(q)
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR', message: 'Liên kết hủy không hợp lệ' } })
  }
  expect(await digestAt()).not.toBeNull()
})
it('người dùng đã bị xóa: link vẫn không lỗi', async () => {
  expect((await post({ u: 'khong-co', t: unsubscribeToken('khong-co') })).status).toBe(204)
})
it('chế độ giả: mọi link đều sai', async () => {
  mode.mock = true
  expect((await post(good())).status).toBe(400)
})
