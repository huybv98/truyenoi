import type { Me } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { createStory, getAuthorDashboard, getAuthorStory, updateStory } from '@/server/services/author'
import { getHomeFeed } from '@/server/services/home'
import { getLibrary, setFollow } from '@/server/services/library'
import { getRelated, queryStories, storyGate } from '@/server/services/stories'
import { setShowAdult } from '@/server/services/users'

vi.mock('@/server/session', () => ({ getViewer: async () => null }))

beforeEach(resetMockState)

// Seeded 18+ stories (spec 2026-12-13-pwa-18): appended, so every other seeded list stays as it was.
const ADULT = ['dem-trang-sai-gon', 'huyet-nguyet-lau']
const U1: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'author', showAdult: false, readerSettings: null }

const all = async (showAdult: boolean) => {
  const [a, b] = [await queryStories({ pageSize: 50 }, showAdult), await queryStories({ pageSize: 50, page: 2 }, showAdult)]
  return { total: a.total, items: [...a.items, ...b.items] }
}

it('mặc định không có truyện 18+ trong danh sách; bật thì có, kèm cờ adult', async () => {
  const off = await all(false)
  expect(off.total).toBe(72)
  expect(off.items.some((s) => s.adult || ADULT.includes(s.slug))).toBe(false)
  const on = await all(true)
  expect(on.total).toBe(74)
  expect(on.items.filter((s) => s.adult).map((s) => s.slug).sort()).toEqual(ADULT)
  expect((await queryStories({ q: 'Đêm Trắng' })).total).toBe(0)
  expect((await queryStories({ q: 'Đêm Trắng' }, true)).items[0]).toMatchObject({ slug: 'dem-trang-sai-gon', adult: true })
  // Ranking goes through the same filter.
  expect((await queryStories({ sort: 'views', period: 'week', pageSize: 50, page: 2 })).items.some((s) => s.adult)).toBe(false)
})

it('truyện liên quan chỉ có truyện 18+ khi bật', async () => {
  // Same genre (Kinh dị) as Huyết Nguyệt Lâu.
  const related = async (on: boolean) => (await getRelated('tho-san-bong-dem', on)).map((s) => s.slug)
  expect(await related(false)).not.toContain('huyet-nguyet-lau')
  expect(await related(true)).toContain('huyet-nguyet-lau')
})

it('bình luận trên truyện 18+ không lên trang chủ khi tắt', async () => {
  const s = (await getRepo().findStoryBySlug('huyet-nguyet-lau'))!
  await getRepo().insertComment({ storyId: s.id, parentId: null, user: { id: 'u1', name: 'Minh An', avatarUrl: null }, body: 'Bình luận 18+', chapterN: null, createdAt: new Date().toISOString() })
  expect((await getHomeFeed(null)).recentComments.some((c) => c.story.slug === 'huyet-nguyet-lau')).toBe(false)
  expect((await getHomeFeed(null, true)).recentComments[0].story.slug).toBe('huyet-nguyet-lau')
  const feed = await getHomeFeed(null)
  expect([...feed.hero, ...feed.updated, ...feed.newNovels, ...feed.newComics].some((x) => x.adult)).toBe(false)
})

it('tủ truyện vẫn có truyện 18+ đã theo dõi, cài đặt tắt', async () => {
  await setFollow('huyet-nguyet-lau', 'u1', true)
  const item = (await getLibrary('u1', 'following')).find((x) => x.story.slug === 'huyet-nguyet-lau')
  expect(item?.story.adult).toBe(true)
})

it('màn chắn: truyện 18+ khi tắt, mở khi bật; truyện thường luôn mở', async () => {
  expect(await storyGate('dem-trang-sai-gon', false)).toBe('adult')
  expect(await storyGate('dem-trang-sai-gon', true)).toBe('open')
  expect(await storyGate('kiem-tam-van-dao', false)).toBe('open')
  expect(await storyGate('khong-co-truyen-nay', true)).toBeNull()
})

it('tác giả gắn cờ 18+ khi tạo; sửa không gửi adult thì giữ nguyên', async () => {
  const s = await createStory(U1, { title: 'Truyện Người Lớn', type: 'text', translated: false, genres: ['ngon-tinh'], status: 'ongoing', description: '', coverKey: null, adult: true })
  expect(s.adult).toBe(true)
  expect((await getAuthorStory(s.id, U1)).adult).toBe(true)
  await updateStory(s.id, U1, { title: 'Tên Khác' })
  expect((await getAuthorDashboard(U1)).stories.find((x) => x.id === s.id)?.adult).toBe(true)
  expect((await updateStory(s.id, U1, { adult: false })).adult).toBe(false)
  const plain = await createStory(U1, { title: 'Truyện Thường', type: 'text', translated: false, genres: ['ngon-tinh'], status: 'ongoing', description: '', coverKey: null })
  expect(plain.adult).toBe(false)
})

it('cài đặt hiện truyện 18+ lưu theo tài khoản; khách 401', async () => {
  expect((await getRepo().findUser('u1'))?.showAdult).toBe(false)
  expect(await setShowAdult(U1, true)).toEqual({ showAdult: true })
  expect((await getRepo().findUser('u1'))?.showAdult).toBe(true)
  expect((await getRepo().findUser('u-khac'))?.showAdult).toBe(false)
  expect(await setShowAdult(U1, false)).toEqual({ showAdult: false })
  expect((await getRepo().findUser('u1'))?.showAdult).toBe(false)
  await expect(setShowAdult(null, true)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
})
