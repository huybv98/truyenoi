import type { Me } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { getRepo } from '@/server/repo'
import { deleteStory, listUsers, mergeStory } from '@/server/services/admin'
import { listChapters } from '@/server/services/chapters'
import { listComments } from '@/server/services/comments'
import { setFollow } from '@/server/services/library'
import { queryStories } from '@/server/services/stories'
import { mediaUrl } from '@/server/media-url'

const ADMIN: Me = { id: 'u-admin', name: 'Quản trị', email: 'a@x', avatarUrl: null, role: 'admin', showAdult: false, readerSettings: null }

it('MOCK=0 chọn pgRepo', async () => {
  const { pgRepo } = await import('@/server/db/repo')
  expect(getRepo()).toBe(pgRepo)
})
it('ký tự đại diện của LIKE được hiểu nghĩa đen', async () => {
  for (const q of ['%', '_', '\\']) expect((await queryStories({ q })).total).toBe(0)
  for (const q of ['%', '_', '\\']) {
    expect((await listChapters('kiem-tam-van-dao', { q }))!.total).toBe(0)
    expect((await listUsers({ q })).total).toBe(0)
  }
})
it('bỏ theo dõi khi chưa theo dõi không giảm followers', async () => {
  const s = (await getRepo().findStoryBySlug('hai-tac-bien-suong'))!
  await setFollow('hai-tac-bien-suong', 'u-khac', false)
  expect((await getRepo().findStoryById(s.id))!.followers).toBe(s.followers)
})
it('gộp truyện chuyển người theo dõi và bình luận rồi xóa nguồn', async () => {
  const src = (await getRepo().findStoryBySlug('quan-tro-cuoi-duong'))!; const dst = (await getRepo().findStoryBySlug('mua-ha-nam-ay'))!
  await getRepo().setFollowing('u-khac', src.id, true)
  await mergeStory(src.id, dst.id, ADMIN)
  expect(await getRepo().findStoryById(src.id)).toBeNull()
  expect(await getRepo().isFollowing('u-khac', dst.id)).toBe(true)
  expect((await listComments('mua-ha-nam-ay', { page: 1 }))!.total).toBeGreaterThan(0)
})
it('gộp truyện: bỏ theo dõi trùng, followers bằng số người theo dõi, cộng số bình luận đã chuyển', async () => {
  const repo = getRepo()
  const src = (await repo.findStoryBySlug('quan-tro-cuoi-duong'))!; const dst = (await repo.findStoryBySlug('mua-ha-nam-ay'))!
  // u1 already follows the target; following the source too must not leave a duplicate.
  await repo.setFollowing('u1', src.id, true)
  await repo.setFollowing('u-khac', src.id, true)
  const moved = (await repo.listCommentPage(src.id, { sort: 'new', viewerId: null, page: 1, pageSize: 50 })).total
  await mergeStory(src.id, dst.id, ADMIN)
  const after = (await repo.findStoryById(dst.id))!
  expect(after.followers).toBe(2)
  expect(after.commentCount).toBe(dst.commentCount + moved)
  expect(await repo.listFollowing('u1')).toContain(dst.id)
})
it('gộp truyện: bình luận ở chương mà truyện đích không có thì thành bình luận cả truyện', async () => {
  const repo = getRepo()
  const src = (await repo.findStoryBySlug('kiem-tam-van-dao'))!; const dst = (await repo.findStoryBySlug('robot-va-meo'))!
  await mergeStory(src.id, dst.id, ADMIN)
  const page = await repo.listCommentPage(dst.id, { chapterN: 312, sort: 'new', viewerId: null, page: 1, pageSize: 50 })
  expect(page.total).toBe(0)
  const all = await repo.listCommentPage(dst.id, { sort: 'new', viewerId: null, page: 1, pageSize: 50 })
  expect(all.roots.every((c) => c.chapterN === null || c.chapterN <= dst.chapterCount)).toBe(true)
  expect(all.replies.length).toBeGreaterThan(0)
})
it('xóa truyện xóa chương, bình luận, theo dõi, tiến độ', async () => {
  const s = (await getRepo().findStoryBySlug('kiem-tam-van-dao'))!
  await deleteStory(s.id, ADMIN)
  expect(await getRepo().findChapter(s.id, 1)).toBeNull()
  expect(await getRepo().isFollowing('u1', s.id)).toBe(false)
  expect(await getRepo().getProgress('u1', s.id)).toBeNull()
})
it('URL ghép từ khóa, khóa giữ nguyên; truyện không bìa dùng ảnh mặc định', async () => {
  const repo = getRepo()
  const s = (await repo.findStoryBySlug('kiem-tam-van-dao'))!
  expect(s.coverKey).toBe('cover/seed-c-peaks-0.webp')
  expect(s.coverUrl).toBe('http://localhost:9000/truyen-test/cover/seed-c-peaks-0.webp')
  expect(s.bannerUrl).toBe('http://localhost:9000/truyen-test/cover/seed-b-peaks.webp')
  expect(mediaUrl(null)).toBe('/cover-placeholder.svg')
  const ch = (await repo.findChapter('kiem-tam-id', 3))!
  expect([ch.audioKey, ch.audio!.url]).toEqual(['audio/seed-sample.mp3', mediaUrl('audio/seed-sample.mp3')])
  const comic = (await repo.findChapter('hai-tac-id', 1))!
  expect(comic.pages).toHaveLength(8)
  expect(comic.pages![0].key).toMatch(/^page\/seed-c-[a-z]+-\d\.webp$/)
  const body = await repo.getChapterBody((await repo.findStoryById('hai-tac-id'))!, comic)
  expect(body.pages![0]).toEqual({ url: mediaUrl(comic.pages![0].key), width: 360, height: 480 })
  const id = await repo.insertStory({
    slug: 'khong-bia', title: 'Không Bìa', type: 'text', status: 'ongoing', translated: false, description: '', summary: '',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: '2026-12-10T07:00:00.000Z', moderation: 'approved',
  })
  expect((await repo.findStoryById(id))!).toMatchObject({ coverKey: null, coverUrl: '/cover-placeholder.svg', bannerUrl: null })
})
it('dung lượng tính từ uploads chưa mồ côi', async () => {
  const repo = getRepo()
  const all = await repo.storageUsed()
  const u1 = await repo.storageUsed('u1')
  expect(all.audio).toBeGreaterThan(0)
  expect(u1.audio).toBeGreaterThan(0)
  expect(all.image).toBeGreaterThan(u1.image)
  expect(await repo.dbSizeBytes()).toBeGreaterThan(1_000_000)
})
it('ghi chương giữ khóa trang và khóa audio, URL đọc ra ghép từ chính khóa đó', async () => {
  const repo = getRepo()
  const keys = ['page/seed-c-sea-0.webp', 'page/seed-c-sea-1.webp']
  const c = await repo.insertChapter({ storyId: 'hai-tac-id', n: 900, title: 'Ghi', pages: keys.map((key) => ({ key, width: 37, height: 21 })), now: '2026-12-10T07:00:00.000Z' })
  await repo.publishChapter(c.id, '2026-12-10T07:01:00.000Z')
  const saved = (await repo.findChapterById(c.id))!
  expect(saved.pages!.map((p) => p.key)).toEqual(keys)
  const body = await repo.getChapterBody((await repo.findStoryById('hai-tac-id'))!, saved)
  expect(body.pages).toEqual(keys.map((key) => ({ url: mediaUrl(key), width: 37, height: 21 })))

  const a = await repo.setChapterAudio('kiem-tam-id:1', { key: 'audio/seed-sample.mp3', durationSec: 60, sizeBytes: 1234, narrator: 'Minh An' }, '2026-12-10T07:02:00.000Z')
  expect([a.audioKey, a.audio!.url]).toEqual(['audio/seed-sample.mp3', mediaUrl('audio/seed-sample.mp3')])
})

it('trùng khóa duy nhất do ghi đồng thời (đã qua kiểm trước của service) thành 409 CONFLICT, không phải 500', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  const conflict = { status: 409, code: 'CONFLICT' }
  // The service pre-check is skipped here, as when two requests pass it at the same time.
  await expect(repo.insertChapter({ storyId: 'kiem-tam-id', n: 1, title: 'x', paragraphs: ['a'], now })).rejects.toMatchObject({ ...conflict, message: 'Số chương đã tồn tại' })
  const c = await repo.insertChapter({ storyId: 'kiem-tam-id', n: 900, title: 'x', paragraphs: ['a'], now })
  await expect(repo.updateChapter(c.id, { n: 1, now })).rejects.toMatchObject({ ...conflict, message: 'Số chương đã tồn tại' })
  const story = { slug: 'kiem-tam-van-dao', title: 'x', type: 'text' as const, status: 'ongoing' as const, translated: false, description: '', summary: '', genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a', name: 'A' }, now, moderation: 'approved' as const }
  await expect(repo.insertStory(story)).rejects.toMatchObject(conflict)
})

it('dọn lượt đọc theo ngày chỉ xóa các ngày trước mốc', async () => {
  // Học Viện Tinh Linh is seeded with 2000 reads on each of days 7–29 back; keeping days 0–9 leaves days 7, 8 and 9.
  await getRepo().deleteDailyViews(vnDay(new Date(), 9))
  expect((await queryStories({ q: 'Học Viện Tinh Linh', sort: 'views', period: 'month' })).items[0].periodViews).toBe(6000)
})
