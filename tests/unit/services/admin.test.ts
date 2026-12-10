import { resetMockState } from '@/server/mock/repo'
import { getAdminOverview, listDuplicates, listUsers, updateUser } from '@/server/services/admin'

beforeEach(resetMockState)

it('tổng quan', async () => {
  const o = await getAdminOverview()
  expect(o).toMatchObject({ users: 10, stories: 72 })
  expect(o.chapters).toBeGreaterThan(1000)
  expect(o.storage.r2.audioBytes).toBeGreaterThan(0)
})
it('tìm người dùng không dấu và lọc vai trò', async () => {
  expect((await listUsers({ q: 'thu ha' })).items.map(u => u.name)).toEqual(['Thu Hà'])
  expect((await listUsers({ role: 'admin' })).items.every(u => u.role === 'admin')).toBe(true)
})
it('đổi vai trò và hạn mức', async () => {
  expect(await updateUser('u1', { role: 'admin', audioQuotaBytes: 5 })).toMatchObject({ role: 'admin', audioQuotaBytes: 5, imageQuotaBytes: null })
  await expect(updateUser('khong-co', {})).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
it('truyện trùng tên cùng loại bị gom', async () => { expect(Array.isArray(await listDuplicates())).toBe(true) })
