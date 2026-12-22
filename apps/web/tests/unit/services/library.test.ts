import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { getHomeFeed } from '@/server/services/home'
import { getLibrary, getReadResume, saveProgress, setFollow } from '@/server/services/library'
import { pageNotifications } from '@/server/services/notifications'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)

it('tiến độ không lùi trừ khi force', async () => {
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 400 })
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 10 })
  expect((await getStory('kiem-tam-van-dao', 'u1'))!.viewer!.readChapter).toBe(400)
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 10, force: true })
  expect((await getStory('kiem-tam-van-dao', 'u1'))!.viewer!.readChapter).toBe(10)
})
it('vị trí trong chương: lưu tỉ lệ làm tròn 2 chữ số hoặc số trang, không lùi theo chương', async () => {
  const resume = async () => { const v = (await getStory('kiem-tam-van-dao', 'u1'))!.viewer!; return [v.readChapter, v.readOffset, v.readPage] }
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 400, offset: 0.4567 })
  expect(await resume()).toEqual([400, 0.46, null])
  expect(await getReadResume('kiem-tam-van-dao', 'u1')).toEqual({ n: 400, offset: 0.46, page: null })
  // An older chapter (scrolling back up the chain) leaves the saved place alone.
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 399, offset: 0.9 })
  expect(await resume()).toEqual([400, 0.46, null])
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 400, page: 7 })
  expect(await resume()).toEqual([400, null, 7])
  // A new chapter without a place starts at its top.
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 401 })
  expect(await resume()).toEqual([401, null, null])
  // Listening keeps the reading place.
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 401, offset: 0.2 })
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'listen', n: 401, positionSec: 3 })
  expect(await resume()).toEqual([401, 0.2, null])
  expect(await getReadResume('kiem-tam-van-dao', null)).toBeNull()
})
it('vị trí trong chương ngoài 0–1 hoặc trang không nguyên dương là 400', async () => {
  await expect(saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 3, offset: 1.5 })).rejects.toMatchObject({ status: 400 })
  await expect(saveProgress('kiem-tam-van-dao', 'u1', { mode: 'read', n: 3, page: 0 })).rejects.toMatchObject({ status: 400 })
})
it('tiến độ nghe lưu vị trí', async () => {
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'listen', n: 310, positionSec: 42 })
  expect((await getStory('kiem-tam-van-dao', 'u1'))!.viewer).toMatchObject({ listenChapter: 310, listenPositionSec: 42 })
})
it('tủ truyện đang đọc xếp theo lần đọc gần nhất', async () => {
  const r = await getLibrary('u1', 'reading')
  expect(r.length).toBeGreaterThan(0)
  expect(r.map(x => x.lastReadAt)).toEqual([...r.map(x => x.lastReadAt)].sort().reverse())
})
it('theo dõi xếp theo cập nhật, bật tắt', async () => {
  const f = await getLibrary('u1', 'following')
  expect(f).toHaveLength(4)
  expect(f.map(x => x.story.updatedAt)).toEqual([...f.map(x => x.story.updatedAt)].sort().reverse())
  expect(await setFollow('kiem-tam-van-dao', 'u1', false)).toEqual({ following: false })
  expect(await getLibrary('u1', 'following')).toHaveLength(3)
})
it('bỏ theo dõi thật giảm followers đúng 1 và không xuống dưới 0', async () => {
  const repo = getRepo()
  const before = (await repo.findStoryBySlug('kiem-tam-van-dao'))!.followers
  await setFollow('kiem-tam-van-dao', 'u1', false)
  expect((await repo.findStoryBySlug('kiem-tam-van-dao'))!.followers).toBe(before - 1)
  const id = await repo.insertStory({
    slug: 'moi-tinh', title: 'Mới Tinh', type: 'text', status: 'ongoing', translated: false, description: 'x', summary: 'x',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: '2026-12-10T07:00:00Z', moderation: 'approved',
  })
  await repo.setFollowing('u1', id, true)
  await repo.setFollowing('u1', id, false)
  await repo.setFollowing('u1', id, false)
  expect((await repo.findStoryById(id))!.followers).toBe(0)
})
it('khách bị từ chối', async () => { await expect(getLibrary(null, 'reading')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' }) })
it('trang chủ: đủ phần, đang đọc chỉ cho người đăng nhập', async () => {
  const g = await getHomeFeed(null)
  expect([g.hero.length, g.updated.length, g.recentComments.length, g.newNovels.length, g.newComics.length, g.newAudio.length]).toEqual([5, 12, 10, 12, 12, 12])
  expect(g.editorPicks.length).toBeGreaterThan(0)
  expect(g.continueReading).toEqual([])
  expect((await getHomeFeed('u1')).continueReading[0]).toMatchObject({ readChapter: 20 }) // tho-san, read 15 minutes ago
})

it('tiến độ nghe không lùi', async () => {
  await saveProgress('kiem-tam-van-dao', 'u1', { mode: 'listen', n: 5, positionSec: 9 })
  expect((await getStory('kiem-tam-van-dao', 'u1'))!.viewer!.listenChapter).toBe(305)
})

it('tiến độ chỉ nghe không hiện trong tab đang đọc', async () => {
  // long-vuong has listen progress only (seed LPROG), no read progress.
  await saveProgress('long-vuong-thuc-tinh', 'u1', { mode: 'listen', n: 12, positionSec: 3 })
  expect((await getLibrary('u1', 'reading')).some((x) => x.story.slug === 'long-vuong-thuc-tinh')).toBe(false)
})
it('truyện chưa có chương đã đăng bị ẩn ở cả hai tab', async () => {
  const repo = getRepo()
  const id = await repo.insertStory({
    slug: 'chua-dang', title: 'Chưa Đăng', type: 'text', status: 'ongoing', translated: false, description: 'x', summary: 'x',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: '2026-12-10T07:00:00Z', moderation: 'approved',
  })
  await repo.setFollowing('u1', id, true)
  await repo.setProgress('u1', id, { read: 1, readOffset: null, readPage: null, listen: null, listenPositionSec: null, lastReadAt: '2026-12-10T07:59:00Z' })
  expect((await getLibrary('u1', 'reading')).some((x) => x.story.id === id)).toBe(false)
  expect((await getLibrary('u1', 'following')).some((x) => x.story.id === id)).toBe(false)
})

it('lưu tiến độ chương N đánh dấu thông báo chương mới <= N của truyện đó, cả khi tiến độ không lùi', async () => {
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 119 })
  expect((await pageNotifications('u1')).items.find((n) => n.id === 'n1')!.read).toBe(false)
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 120 })
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'read', n: 3 }) // lower than stored: progress stays, marking still runs
  const p = await pageNotifications('u1')
  expect(p.items.find((n) => n.id === 'n1')!.read).toBe(true)
  expect(p.items.find((n) => n.id === 'n2')!.read).toBe(false) // reply rows are never touched by reading
})
it('nghe chương cũng đánh dấu', async () => {
  await saveProgress('mua-ha-nam-ay', 'u1', { mode: 'listen', n: 120, positionSec: 5 })
  expect((await pageNotifications('u1')).items.find((n) => n.id === 'n1')!.read).toBe(true)
})
it('truyện bị gỡ hoặc chưa duyệt không còn trong Đang đọc, Theo dõi và Đọc tiếp ở trang chủ', async () => {
  const repo = getRepo()
  const s = (await repo.findStoryBySlug('kiem-tam-van-dao'))!
  await saveProgress(s.slug, 'u-kiem-khach', { mode: 'read', n: 5 })
  await setFollow(s.slug, 'u-kiem-khach', true)
  const has = async () => [
    (await getLibrary('u-kiem-khach', 'reading')).some((x) => x.story.id === s.id),
    (await getLibrary('u-kiem-khach', 'following')).some((x) => x.story.id === s.id),
    (await getHomeFeed('u-kiem-khach')).continueReading.some((x) => x.story.id === s.id),
  ]
  expect(await has()).toEqual([true, true, true])
  for (const moderation of ['rejected', 'pending'] as const) {
    await repo.updateStory(s.id, { moderation })
    expect(await has()).toEqual([false, false, false])
  }
})
