import { resetMockState } from '@/server/mock/repo'
import { listNotifications } from '@/server/services/notifications'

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
