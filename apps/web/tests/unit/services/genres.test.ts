import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createStory } from '@/server/services/author'
import { createGenre, deleteGenre, renameGenre, reorderGenres } from '@/server/services/genres'
import { getStory, listGenres } from '@/server/services/stories'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const ADMIN = viewerOf('u-thu-ha', 'admin')
const slugs = async () => (await listGenres()).map((g) => g.slug)

it('thêm thể loại: slug không dấu, nằm cuối danh sách; tên trùng hoặc sai độ dài bị từ chối', async () => {
  expect(await createGenre(ADMIN, '  Xuyên Không  ')).toEqual({ slug: 'xuyen-khong', name: 'Xuyên Không' })
  expect((await slugs()).at(-1)).toBe('xuyen-khong')
  await expect(createGenre(ADMIN, 'xuyên không')).rejects.toMatchObject({ status: 409, message: 'Thể loại này đã có' })
  await expect(createGenre(ADMIN, 'Tiên Hiệp')).rejects.toMatchObject({ status: 409 })
  await expect(createGenre(ADMIN, 'x')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await expect(createGenre(ADMIN, '!!')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await expect(createGenre(ADMIN, 'a'.repeat(41))).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
})
it('đổi tên giữ slug, truyện hiện tên mới', async () => {
  expect(await renameGenre(ADMIN, 'tien-hiep', 'Tiên Hiệp Cổ')).toEqual({ slug: 'tien-hiep', name: 'Tiên Hiệp Cổ' })
  expect((await getStory('kiem-tam-van-dao', null))!.genres.find((g) => g.slug === 'tien-hiep')!.name).toBe('Tiên Hiệp Cổ')
  await expect(renameGenre(ADMIN, 'tien-hiep', 'Huyền Huyễn')).rejects.toMatchObject({ status: 409 })
  await expect(renameGenre(ADMIN, 'khong-co', 'Gì Đó')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  // Its own name with other casing is not a clash.
  expect(await renameGenre(ADMIN, 'tien-hiep', 'tiên hiệp cổ')).toMatchObject({ name: 'tiên hiệp cổ' })
})
it('đổi thứ tự cần đúng bộ slug hiện có', async () => {
  const all = await slugs()
  const moved = [all[1], all[0], ...all.slice(2)]
  await reorderGenres(ADMIN, moved)
  expect(await slugs()).toEqual(moved)
  await expect(reorderGenres(ADMIN, moved.slice(1))).rejects.toMatchObject({ status: 409 })
  await expect(reorderGenres(ADMIN, [...moved.slice(1), 'la'])).rejects.toMatchObject({ status: 409 })
  await expect(reorderGenres(ADMIN, [...moved, moved[0]])).rejects.toMatchObject({ status: 409 })
})
it('xóa: thể loại có truyện thì 409 kèm số truyện, kể cả truyện chưa duyệt; không còn truyện thì xóa được', async () => {
  await createGenre(ADMIN, 'Xuyên Không')
  await createStory(viewerOf('u1', 'author'), { title: 'Xuyên Thử', type: 'text', translated: false, genres: ['xuyen-khong'], status: 'ongoing', description: 'x', coverKey: null })
  await expect(deleteGenre(ADMIN, 'xuyen-khong')).rejects.toMatchObject({ status: 409, message: 'Thể loại đang có 1 truyện' })
  const id = (await getRepo().listStoriesByOwner('u1')).find((s) => s.title === 'Xuyên Thử')!.id
  await getRepo().deleteStory(id)
  await deleteGenre(ADMIN, 'xuyen-khong')
  expect(await slugs()).not.toContain('xuyen-khong')
  await expect(deleteGenre(ADMIN, 'xuyen-khong')).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
it('chỉ admin', async () => {
  for (const v of [viewerOf('u-mai-chi', 'mod'), viewerOf('u1', 'author'), null]) {
    await expect(createGenre(v, 'Mới Toanh')).rejects.toMatchObject({ status: v ? 403 : 401 })
    await expect(deleteGenre(v, 'tien-hiep')).rejects.toMatchObject({ status: v ? 403 : 401 })
  }
})
