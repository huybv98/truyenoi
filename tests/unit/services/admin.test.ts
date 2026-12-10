import { getStory, queryStories } from '@/server/services/stories'
import { resetMockState } from '@/server/mock/repo'
import { deleteStory, getAdminOverview, listDuplicates, listUsers, mergeStory, updateUser } from '@/server/services/admin'

beforeEach(resetMockState)

it('tổng quan', async () => {
  const o = await getAdminOverview()
  expect(o).toMatchObject({ users: 11, stories: 72 })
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
it('truyện trùng tên cùng loại bị gom', async () => {
  const d = await listDuplicates()
  expect(d).toHaveLength(1)
  expect(d[0].duplicateOf.slug).toBe('mua-ha-nam-ay')
  expect(d[0].story.title).toBe('Mùa Hạ Năm Ấy')
  expect(d[0].story.slug).not.toBe('mua-ha-nam-ay')
  expect(d[0].uploader).toBe(d[0].story.author.name)
})

it('sửa đối tượng người dùng trả về không đổi dữ liệu', async () => {
  const u = await updateUser('u1', { audioQuotaBytes: 7 })
  u.audioQuotaBytes = 99
  expect((await listUsers({ q: 'minh an' })).items[0].audioQuotaBytes).toBe(7)
})

it('gộp và xóa truyện chỉ dành cho admin', async () => {
  await updateUser('u-khac', { role: 'admin' })
  const [a, b] = (await queryStories({ pageSize: 2 })).items
  await expect(mergeStory(a.id, b.id, 'u1')).rejects.toMatchObject({ status: 403 })
  await expect(deleteStory(a.id, null)).rejects.toMatchObject({ status: 401 })
  await expect(mergeStory(a.id, a.id, 'u-khac')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await mergeStory(a.id, b.id, 'u-khac')
  expect(await getStory(a.slug, null)).toBeNull()
  await deleteStory(b.id, 'u-khac')
  expect(await getStory(b.slug, null)).toBeNull()
  await expect(deleteStory(b.id, 'u-khac')).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
