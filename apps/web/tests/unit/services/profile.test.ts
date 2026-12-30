import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo, isMockMode } from '@/server/repo'
import { addComment, listComments } from '@/server/services/comments'
import { getSavedAuthor, updateProfile } from '@/server/services/profile'
import { listReviews } from '@/server/services/reviews'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const READER = viewerOf('u-kiem-khach', 'reader')
const KIEM_TAM = 'kiem-tam-van-dao'

it('đổi tên hiển thị: cắt khoảng trắng, 2–50 ký tự, khách 401', async () => {
  const me = await updateProfile(READER, { name: '  Khách Mới  ' })
  expect(me).toMatchObject({ id: READER.id, name: 'Khách Mới', role: 'reader' })
  expect((await getRepo().findUser(READER.id))?.name).toBe('Khách Mới')
  for (const name of ['a', 'x'.repeat(51), '   ']) {
    await expect(updateProfile(READER, { name })).rejects.toMatchObject({ status: 400, fields: { name: 'Tên hiển thị dài 2–50 ký tự' } })
  }
  await expect(updateProfile(null, { name: 'Ai Đó' })).rejects.toMatchObject({ status: 401 })
})

it('tên mới hiện ở bình luận và đánh giá cũ', async () => {
  const c = await addComment(KIEM_TAM, READER.id, { body: 'Bình luận trước khi đổi tên' })
  await updateProfile(READER, { name: 'Tên Mới' })
  const items = (await listComments(KIEM_TAM))!.items
  expect(items.find((x) => x.id === c.id)?.user.name).toBe('Tên Mới')
  const reviewer = (await listReviews(KIEM_TAM))!.items[0].user
  await updateProfile(viewerOf(reviewer.id, 'reader'), { name: 'Người Chấm' })
  expect((await listReviews(KIEM_TAM))!.items[0].user.name).toBe('Người Chấm')
})

it('gỡ ảnh khi chưa có ảnh không lỗi', async () => {
  expect((await updateProfile(READER, { avatarKey: null })).avatarUrl).toBeNull()
})

// Mock mode has no file store, so the key stands for a seeded picture; tests/db/uploads.test.ts covers real files.
it.runIf(isMockMode())('mock: đặt ảnh đại diện hiện ở hồ sơ, bình luận, đánh giá; gỡ ảnh thì hết', async () => {
  const c = await addComment(KIEM_TAM, READER.id, { body: 'Có ảnh' })
  const me = await updateProfile(READER, { avatarKey: `avatar/${crypto.randomUUID()}.webp` })
  expect(me.avatarUrl).toMatch(/^\/mock\/img\//)
  expect((await listComments(KIEM_TAM))!.items.find((x) => x.id === c.id)?.user.avatarUrl).toBe(me.avatarUrl)
  expect((await updateProfile(READER, { avatarKey: null })).avatarUrl).toBeNull()
  expect((await listComments(KIEM_TAM))!.items.find((x) => x.id === c.id)?.user.avatarUrl).toBeNull()
})

it('tên tác giả mặc định: đặt, giữ khi chỉ đổi tên hiển thị, gỡ bằng null, sai độ dài thì không lưu gì', async () => {
  const GROUP = { kind: 'group' as const, name: 'Gió Bắc' }
  expect(await getSavedAuthor(READER)).toBeNull()
  const me = await updateProfile(READER, { author: GROUP })
  expect(me).not.toHaveProperty('author')
  expect(await getSavedAuthor(READER)).toEqual(GROUP)
  await updateProfile(READER, { name: 'Tên Mới' })
  expect(await getSavedAuthor(READER)).toEqual(GROUP)
  await expect(updateProfile(READER, { name: 'Tên Khác', author: { kind: 'person', name: 'a' } })).rejects.toMatchObject({ status: 400, fields: { author: 'Tên tác giả dài 2–50 ký tự' } })
  expect((await getRepo().findUser(READER.id))!.name).toBe('Tên Mới')
  await updateProfile(READER, { author: null })
  expect(await getSavedAuthor(READER)).toBeNull()
})
