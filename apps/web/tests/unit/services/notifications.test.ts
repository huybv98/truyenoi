import { resetMockState } from '@/server/mock/repo'
import { listNotifications, markAllNotificationsRead, markNotificationRead, pageNotifications, unreadCount } from '@/server/services/notifications'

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
it('pageNotifications có unreadCount đếm mọi dòng chưa đọc', async () => {
  expect((await pageNotifications('u1')).unreadCount).toBe(2) // n1, n2
})
it('đánh dấu một dòng: chỉ dòng đó, gọi lại vẫn được, id lạ thì 404', async () => {
  await markNotificationRead('u1', 'n2')
  await markNotificationRead('u1', 'n2')
  const p = await pageNotifications('u1')
  expect(p.items.find((n) => n.id === 'n2')!.read).toBe(true)
  expect(p.items.find((n) => n.id === 'n1')!.read).toBe(false)
  expect(p.unreadCount).toBe(1)
  await expect(markNotificationRead('u1', 'khong-co')).rejects.toMatchObject({ status: 404 })
  await expect(markNotificationRead(null, 'n1')).rejects.toMatchObject({ status: 401 })
})
it('đọc hết: unreadCount về 0', async () => {
  await markAllNotificationsRead('u1')
  expect((await pageNotifications('u1')).unreadCount).toBe(0)
  expect(await unreadCount('u1')).toBe(0)
})
