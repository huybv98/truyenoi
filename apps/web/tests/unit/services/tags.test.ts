import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { createStory, getAuthorStory, updateStory } from '@/server/services/author'
import { getStory, queryStories, searchTags } from '@/server/services/stories'

let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = viewerOf('u1', 'author')
beforeEach(() => { resetMockState(); session = U1 })

const storyInput = { title: 'Truyện Có Tag', type: 'text' as const, translated: false, genres: ['tien-hiep'], status: 'ongoing' as const, description: '', coverKey: null }

it('seed: trang truyện có tag theo thứ tự nhập, lọc khám phá theo một tag', async () => {
  expect((await getStory('kiem-tam-van-dao', null))!.tags).toEqual([{ slug: 'tu-luyen', name: 'tu luyện' }, { slug: 'kiem-hiep', name: 'kiếm hiệp' }, { slug: 'nhiet-huyet', name: 'nhiệt huyết' }])
  const hot = await queryStories({ tag: 'nhiet-huyet', pageSize: 50 })
  expect(hot.items.map((s) => s.slug).sort()).toEqual(['kiem-tam-van-dao', 'tho-san-bong-dem'].sort())
  expect((await queryStories({ tag: 'khong-co' })).total).toBe(0)
})

it('gợi ý: khớp slug không dấu, nhiều truyện trước, chỉ tag đang dùng', async () => {
  expect((await searchTags('Hài')).map((t) => t.slug)).toEqual(['hai-huoc'])
  expect((await searchTags('h')).map((t) => t.slug).slice(0, 2)).toEqual(['hai-huoc', 'nhiet-huyet'])
  expect(await searchTags('  ')).toEqual([])
})

it('tác giả gắn, sửa, gỡ tag; tag trùng gộp; quá 10 tag hoặc tag hỏng là lỗi trường tags', async () => {
  const d = await createStory(U1, { ...storyInput, tags: ['Hài Hước', 'hai huoc', 'Đô thị'] })
  expect(d.tags).toEqual([{ slug: 'hai-huoc', name: 'hài hước' }, { slug: 'do-thi', name: 'đô thị' }])
  expect((await getAuthorStory(d.id, U1)).tags).toEqual(['hài hước', 'đô thị'])
  expect((await updateStory(d.id, U1, { title: 'Đổi tên' })).tags.length).toBe(2)
  expect((await updateStory(d.id, U1, { tags: ['đô thị'] })).tags).toEqual([{ slug: 'do-thi', name: 'đô thị' }])
  expect((await updateStory(d.id, U1, { tags: [] })).tags).toEqual([])
  await expect(updateStory(d.id, U1, { tags: Array.from({ length: 11 }, (_, i) => `t${i}`) })).rejects.toMatchObject({ status: 400, fields: { tags: 'Tối đa 10 tag' } })
  await expect(createStory(U1, { ...storyInput, tags: ['x'.repeat(31)] })).rejects.toMatchObject({ status: 400, fields: { tags: 'Mỗi tag dài 1–30 ký tự, có chữ hoặc số' } })
})
