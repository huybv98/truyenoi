import { resetMockState } from '@/server/mock/repo'
import { listNotifications, pageNotifications } from '@/server/services/notifications'

beforeEach(resetMockState)

it('thông báo giả đủ 3 loại, mới nhất trước', async () => {
  const list = await listNotifications('u1')
  expect(new Set(list.map((n) => n.kind))).toEqual(new Set(['new_chapter', 'reply', 'system']))
  const times = list.map((n) => n.createdAt)
  expect(times).toEqual([...times].sort().reverse())
  expect(list.every((n) => n.href.startsWith('/'))).toBe(true)
})
it('cần đăng nhập', async () => {
  await expect(listNotifications(null)).rejects.toMatchObject({ status: 401 })
})
it('phân trang thông báo: 20 mục mỗi trang, mới nhất trước', async () => {
  const p = await pageNotifications('u1')
  expect(p).toMatchObject({ page: 1, pageSize: 20, total: 4, hasMore: false })
  expect(p.items).toEqual(await listNotifications('u1'))
  expect((await pageNotifications('u1', 2)).items).toEqual([])
  await expect(pageNotifications(null)).rejects.toMatchObject({ status: 401 })
})
