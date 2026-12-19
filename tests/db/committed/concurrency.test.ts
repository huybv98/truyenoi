import { and, eq } from 'drizzle-orm'
import { Client } from 'pg'
import { db } from '@/server/db/client'
import { readingProgress, stories, storyDailyViews } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { saveProgress } from '@/server/services/library'

// Runs on real pool connections (no per-test rollback), so every test undoes its likes, follows and reviews.
const STORY = 'long-vuong-id' // followed by neither u1 nor u-khac in the seed
// Users with no seeded review of STORY.
const RATERS = ['u1', 'u-khac', 'u-kiem-khach', 'u-thu-ha', 'u-bao-ngoc', 'u-tuan-kiet', 'u-mai-chi', 'u-duc-huy', 'u-phuong-linh']
// A day far before the seed's 30 days, so its row is this test's alone and cleanup removes only it.
const PAST_DAY = '2000-01-01'
const PAST_DAY_AFTER = '2000-01-02'
let comment = ''
let views: number | undefined

afterEach(async () => {
  for (const u of ['u1', 'u-khac']) {
    if (comment) await getRepo().setLike(comment, u, false)
    await getRepo().setFollowing(u, STORY, false)
  }
  for (const u of RATERS) await getRepo().deleteReview(STORY, u)
  if (views !== undefined) await db().update(stories).set({ views }).where(eq(stories.id, STORY))
  await getRepo().deleteDailyViews(PAST_DAY_AFTER)
  views = undefined
})

const recent = async () => {
  const c = (await getRepo().listRecentComments(1))[0]
  comment = c.id
  return c
}

it('ghi qua db() thấy được từ kết nối khác: không nằm trong transaction rollback của setup', async () => {
  const c = await recent()
  await getRepo().setLike(c.id, 'u1', true)
  const other = new Client({ connectionString: process.env.DATABASE_URL })
  await other.connect()
  try {
    expect((await other.query<{ likes: number }>('select likes from comments where id = $1', [c.id])).rows[0].likes).toBe(c.likes + 1)
  } finally {
    await other.end()
  }
})
it('hai lượt thích cùng lúc không mất lượt', async () => {
  const c = await recent()
  await Promise.all([getRepo().setLike(c.id, 'u1', true), getRepo().setLike(c.id, 'u-khac', true)])
  expect((await getRepo().findComment(c.id))!.likes).toBe(c.likes + 2)
})
it('cùng một người thích hai lần cùng lúc chỉ tính một', async () => {
  const c = await recent()
  await Promise.all([getRepo().setLike(c.id, 'u1', true), getRepo().setLike(c.id, 'u1', true)])
  expect((await getRepo().findComment(c.id))!.likes).toBe(c.likes + 1)
})
it('hai người theo dõi cùng lúc không mất lượt, một người bấm hai lần chỉ tính một', async () => {
  const before = (await getRepo().findStoryById(STORY))!.followers
  await Promise.all([getRepo().setFollowing('u1', STORY, true), getRepo().setFollowing('u-khac', STORY, true), getRepo().setFollowing('u1', STORY, true)])
  expect((await getRepo().findStoryById(STORY))!.followers).toBe(before + 2)
  await Promise.all([getRepo().setFollowing('u1', STORY, false), getRepo().setFollowing('u1', STORY, false)])
  expect((await getRepo().findStoryById(STORY))!.followers).toBe(before + 1)
})
it('lượt xem tăng cùng lúc trên nhiều kết nối không mất lượt', async () => {
  views = (await getRepo().findStoryById(STORY))!.views
  // More calls than one connection, so the pool spreads them over several and a read-then-write would lose some.
  // The first calls race to create the day's row: the upsert must neither fail on the key nor drop a count.
  await Promise.all(Array.from({ length: 10 }, () => getRepo().incrementViews(STORY, PAST_DAY)))
  expect((await getRepo().findStoryById(STORY))!.views).toBe(views + 10)
  const [row] = await db().select().from(storyDailyViews).where(and(eq(storyDailyViews.storyId, STORY), eq(storyDailyViews.day, PAST_DAY)))
  expect(row.views).toBe(10)
})
it('nhiều người chấm cùng lúc: số lượt và trung bình gộp đủ mọi người, chấm trùng chỉ tính một', async () => {
  const before = (await getRepo().findStoryById(STORY))!
  const review = (id: string) => getRepo().saveReview({ storyId: STORY, user: { id, name: id, avatarUrl: null }, stars: 5, body: '', now: new Date().toISOString() })
  await Promise.all([...RATERS, 'u1'].map(review))
  const after = (await getRepo().findStoryById(STORY))!
  expect(after.ratingCount).toBe(before.ratingCount + RATERS.length)
  expect(after.rating).toBeCloseTo((before.rating * before.ratingCount + 5 * RATERS.length) / (before.ratingCount + RATERS.length), 10)
})

it('đọc và nghe lưu tiến độ cùng lúc: không phần nào bị đè, tiến độ không lùi', async () => {
  const slug = (await getRepo().findStoryById(STORY))!.slug
  const clear = () => db().delete(readingProgress).where(and(eq(readingProgress.userId, 'u1'), eq(readingProgress.storyId, STORY)))
  try {
    for (let i = 0; i < 10; i++) {
      await clear()
      await Promise.all([
        saveProgress(slug, 'u1', { mode: 'read', n: 3 }), saveProgress(slug, 'u1', { mode: 'listen', n: 2, positionSec: 5 }),
        saveProgress(slug, 'u1', { mode: 'read', n: 2 }),
      ])
      expect(await getRepo().getProgress('u1', STORY)).toMatchObject({ read: 3, listen: 2, listenPositionSec: 5 })
    }
  } finally { await clear() }
})
