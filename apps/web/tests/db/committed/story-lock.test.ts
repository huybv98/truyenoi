import { sql } from 'drizzle-orm'
import { Client } from 'pg'
import { db } from '@/server/db/client'
import { getRepo } from '@/server/repo'

// Real pool connections (no per-test rollback): every test restores the stories it touches.
const STORY = 'long-vuong-id'

let blocker: Client
let saved: { chapter_count: number; updated_at: Date; has_audio: boolean; followers: number }

beforeEach(async () => {
  blocker = new Client({ connectionString: process.env.DATABASE_URL })
  await blocker.connect()
  saved = (await blocker.query('select chapter_count, updated_at, has_audio, followers from stories where id = $1', [STORY])).rows[0]
})

afterEach(async () => {
  await blocker.query('rollback')
  await blocker.query('delete from chapters where story_id = $1 and n >= 900', [STORY])
  await blocker.query("delete from follows where story_id = $1 and user_id in ('u1', 'u-khac')", [STORY])
  await blocker.query("delete from stories where slug = 'nguon-gop-dua'")
  await blocker.query('update stories set chapter_count = $2, updated_at = $3, has_audio = $4, followers = $5 where id = $1',
    [STORY, saved.chapter_count, saved.updated_at, saved.has_audio, saved.followers])
  await blocker.end()
})

// Holds the story row so the writers queue behind it in a known order; NO KEY UPDATE still lets them insert rows that reference it.
async function holdStory() {
  await blocker.query('begin')
  await blocker.query('select 1 from stories where id = $1 for no key update', [STORY])
}
// Polled outside the blocker's transaction: pg_stat_activity is frozen for the rest of a transaction once read.
async function waitForLockWaiters(n: number) {
  for (let i = 0; i < 200; i++) {
    const { rows: [r] } = await db().execute<{ n: number }>(sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)
    if (r.n >= n) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`timed out waiting for ${n} lock waiters`)
}

it('hai lần đăng chương cùng lúc trên hai kết nối: chapterCount là số chương cao nhất, không mất cập nhật', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  const high = await repo.insertChapter({ storyId: STORY, n: 902, title: 'Cao', paragraphs: ['a'], now })
  const low = await repo.insertChapter({ storyId: STORY, n: 901, title: 'Thấp', paragraphs: ['a'], now })
  await holdStory()
  // The higher chapter queues first, so without a row lock the lower one recounts from a snapshot that misses it.
  const first = repo.publishChapter(high.id, now)
  await waitForLockWaiters(1)
  const second = repo.publishChapter(low.id, now)
  await waitForLockWaiters(2)
  await blocker.query('rollback')
  await Promise.all([first, second])
  expect((await repo.findStoryById(STORY))!.chapterCount).toBe(902)
})

it('gộp truyện cùng lúc với một lượt theo dõi truyện đích: followers bằng số người theo dõi thật', async () => {
  const repo = getRepo()
  const src = await repo.insertStory({
    slug: 'nguon-gop-dua', title: 'Nguồn Gộp Đua', type: 'text', status: 'ongoing', translated: false, description: '', summary: '',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: new Date().toISOString(), moderation: 'approved',
  })
  await repo.setFollowing('u-khac', src, true)
  await holdStory()
  // The follow queues first; without a row lock the merge recounts from a snapshot that misses it.
  const follow = repo.setFollowing('u1', STORY, true)
  await waitForLockWaiters(1)
  const merge = repo.mergeStory(src, STORY)
  await waitForLockWaiters(2)
  await blocker.query('rollback')
  await Promise.all([follow, merge])
  const { rows } = await blocker.query<{ n: number }>('select count(*)::int as n from follows where story_id = $1', [STORY])
  expect((await repo.findStoryById(STORY))!.followers).toBe(rows[0].n)
})
