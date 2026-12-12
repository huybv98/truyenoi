import { eq } from 'drizzle-orm'
import { Client } from 'pg'
import { db } from '@/server/db/client'
import { stories } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Runs on real pool connections (no per-test rollback), so every test undoes its likes and follows.
const STORY = 'long-vuong-id' // followed by neither u1 nor u-khac in the seed
let comment = ''
let views: number | undefined

afterEach(async () => {
  for (const u of ['u1', 'u-khac']) {
    if (comment) await getRepo().setLike(comment, u, false)
    await getRepo().setFollowing(u, STORY, false)
  }
  if (views !== undefined) await db().update(stories).set({ views }).where(eq(stories.id, STORY))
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
  await Promise.all(Array.from({ length: 10 }, () => getRepo().incrementViews(STORY)))
  expect((await getRepo().findStoryById(STORY))!.views).toBe(views + 10)
})
