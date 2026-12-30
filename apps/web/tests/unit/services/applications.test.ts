import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { approveApplication, getMyApplication, listAuthorApplications, rejectApplication, submitApplication } from '@/server/services/applications'
import { listNotifications } from '@/server/services/notifications'
import { getSavedAuthor, updateProfile } from '@/server/services/profile'

beforeEach(resetMockState)
afterEach(() => { vi.useRealTimers() })

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
// Kiếm Khách is a seeded reader with no application; Bảo Ngọc has the seeded pending one.
const READER = viewerOf('u-kiem-khach', 'reader')
const ADMIN = viewerOf('u-thu-ha', 'admin')
const input = { penName: 'Kiếm Khách Bút', intro: 'Tôi viết kiếm hiệp đã ba năm.', sampleUrl: 'https://example.com/kiem' }
const role = async (id: string) => (await getRepo().findUser(id))!.role

it('gửi đơn: chưa có thì null, gửi xong là đơn chờ duyệt; lỗi theo trường', async () => {
  expect(await getMyApplication(READER)).toBeNull()
  await expect(submitApplication(READER, { ...input, penName: 'a' })).rejects.toMatchObject({ status: 400, fields: { penName: 'Bút danh dài 2–50 ký tự' } })
  const a = await submitApplication(READER, { ...input, penName: ' Kiếm Khách Bút ' })
  expect(a).toMatchObject({ penName: 'Kiếm Khách Bút', intro: input.intro, sampleUrl: input.sampleUrl, status: 'pending', note: null, decidedAt: null })
  expect(await getMyApplication(READER)).toEqual(a)
  await expect(submitApplication(READER, input)).rejects.toMatchObject({ status: 409, message: 'Bạn đã có một đơn đang chờ duyệt' })
  await expect(getMyApplication(null)).rejects.toMatchObject({ status: 401 })
})
it('tác giả và admin (theo phiên) không cần gửi đơn', async () => {
  for (const r of ['author', 'admin'] as const) {
    await expect(submitApplication(viewerOf('u-kiem-khach', r), input)).rejects.toMatchObject({ status: 409, message: 'Bạn đã có quyền đăng truyện' })
  }
})
it('mod (theo phiên) không gửi đơn tác giả: duyệt sẽ làm mất quyền kiểm duyệt', async () => {
  await expect(submitApplication(viewerOf('u-kiem-khach', 'mod'), input)).rejects.toMatchObject({ status: 409, message: 'Tài khoản kiểm duyệt không đăng ký tác giả được, hãy liên hệ quản trị viên' })
})
it('duyệt đơn của người đã thành mod sau khi gửi: giữ vai trò mod', async () => {
  const a = await submitApplication(READER, input)
  await getRepo().updateUser('u-kiem-khach', { role: 'mod' })
  await approveApplication(a.id, ADMIN)
  expect(await role('u-kiem-khach')).toBe('mod')
})
it('admin thấy đơn cũ trước, kèm tên và email', async () => {
  const a = await submitApplication(READER, input)
  const list = await listAuthorApplications()
  expect(list.items.map((x) => [x.user.name, x.penName])).toEqual([['Bảo Ngọc', 'Ngọc Bảo'], ['Kiếm Khách', 'Kiếm Khách Bút']])
  expect(list.items[1]).toMatchObject({ id: a.id, user: { id: 'u-kiem-khach', email: 'kiem-khach@example.com' } })
  expect((await listAuthorApplications({ status: 'approved' })).total).toBe(0)
})
it('duyệt: thành tác giả, có thông báo, quyết định lại là 409', async () => {
  const a = await submitApplication(READER, input)
  await approveApplication(a.id, ADMIN)
  expect(await role('u-kiem-khach')).toBe('author')
  expect(await getMyApplication(READER)).toMatchObject({ status: 'approved', note: null })
  expect((await listNotifications('u-kiem-khach'))[0]).toMatchObject({ kind: 'system', text: 'Đơn đăng ký tác giả của bạn đã được duyệt. Bạn có thể đăng truyện ngay.', href: '/tac-gia', read: false })
  await expect(approveApplication(a.id, ADMIN)).rejects.toMatchObject({ status: 409 })
  await expect(rejectApplication(a.id, 'x', ADMIN)).rejects.toMatchObject({ status: 409 })
  expect((await listAuthorApplications()).items.map((x) => x.id)).not.toContain(a.id)
})
it('duyệt: bút danh trong đơn thành bút danh ở hồ sơ, tên hiển thị không đổi', async () => {
  const a = await submitApplication(READER, { ...input, penName: 'Kiếm  Khách Bút' })
  expect(await getSavedAuthor(READER)).toBeNull()
  await approveApplication(a.id, ADMIN)
  expect(await getSavedAuthor(READER)).toEqual({ kind: 'person', name: 'Kiếm Khách Bút' })
  expect((await getRepo().findUser(READER.id))!.name).toBe('Kiếm Khách')
})
it('duyệt: bút danh ghi sẵn chữ Nhóm thì hồ sơ hiện là nhóm', async () => {
  const a = await submitApplication(READER, { ...input, penName: 'Nhóm Mây Trắng' })
  await approveApplication(a.id, ADMIN)
  expect(await getSavedAuthor(READER)).toEqual({ kind: 'group', name: 'Mây Trắng' })
})
it('duyệt: hồ sơ đã có bút danh thì giữ; từ chối thì không chép', async () => {
  const [seeded] = (await listAuthorApplications()).items
  await rejectApplication(seeded.id, 'x', ADMIN)
  expect(await getSavedAuthor(viewerOf('u-bao-ngoc', 'reader'))).toBeNull()
  const a = await submitApplication(READER, input)
  await updateProfile(READER, { author: { kind: 'person', name: 'Tên Đã Đặt' } })
  await approveApplication(a.id, ADMIN)
  expect(await getSavedAuthor(READER)).toEqual({ kind: 'person', name: 'Tên Đã Đặt' })
})
it('từ chối: bắt buộc lý do, vẫn là độc giả, gửi lại sau 7 ngày', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T10:00:00Z'))
  const a = await submitApplication(READER, input)
  await expect(rejectApplication(a.id, ' ', ADMIN)).rejects.toMatchObject({ status: 400, fields: { note: 'Nhập lý do từ chối' } })
  await rejectApplication(a.id, ' Chưa có tác phẩm mẫu ', ADMIN)
  expect(await role('u-kiem-khach')).toBe('reader')
  expect(await getMyApplication(READER)).toMatchObject({ status: 'rejected', note: 'Chưa có tác phẩm mẫu', decidedAt: '2026-12-13T10:00:00.000Z' })
  expect((await listNotifications('u-kiem-khach'))[0]).toMatchObject({ text: 'Đơn đăng ký tác giả của bạn bị từ chối: Chưa có tác phẩm mẫu', href: '/toi/dang-ky-tac-gia' })
  vi.setSystemTime(new Date('2026-12-20T09:59:59Z'))
  await expect(submitApplication(READER, input)).rejects.toMatchObject({ status: 409, message: 'Bạn có thể gửi lại đơn từ 17:00 20/12/2026' })
  vi.setSystemTime(new Date('2026-12-20T10:00:00Z'))
  expect((await submitApplication(READER, input)).status).toBe('pending')
})
it('chỉ admin quyết định; đơn không có là 404', async () => {
  const [seeded] = (await listAuthorApplications()).items
  await expect(approveApplication(seeded.id, viewerOf('u1', 'author'))).rejects.toMatchObject({ status: 403 })
  await expect(rejectApplication(seeded.id, 'x', null)).rejects.toMatchObject({ status: 401 })
  await expect(approveApplication('khong-co', ADMIN)).rejects.toMatchObject({ status: 404 })
})
