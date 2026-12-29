import { Client } from 'pg'
import { getRepo } from '@/server/repo'

// Real pool connections (no per-test rollback): every test removes the chapters, follows, notices and stories it adds.
const STORY = 'long-vuong-id' // followed by neither u1 nor u-khac in the seed
const TEMP_SLUG = 'hen-gio-cho-duyet'

let raw: Client
let saved: { chapter_count: number; updated_at: Date; has_audio: boolean; followers: number; slug: string }

beforeEach(async () => {
  raw = new Client({ connectionString: process.env.DATABASE_URL })
  await raw.connect()
  saved = (await raw.query('select chapter_count, updated_at, has_audio, followers, slug from stories where id = $1', [STORY])).rows[0]
})

afterEach(async () => {
  await raw.query("delete from notifications where user_id = 'u-khac' and (href like $1 or href like $2)", [`/truyen/${saved.slug}/chuong/95%`, `/truyen/${TEMP_SLUG}/%`])
  await raw.query('delete from chapters where story_id = $1 and n >= 950', [STORY])
  await raw.query("delete from follows where story_id = $1 and user_id = 'u-khac'", [STORY])
  await raw.query('delete from stories where slug = $1', [TEMP_SLUG])
  await raw.query("update \"user\" set banned_at = null where id = 'u1'")
  await raw.query('update stories set chapter_count = $2, updated_at = $3, has_audio = $4, followers = $5 where id = $1',
    [STORY, saved.chapter_count, saved.updated_at, saved.has_audio, saved.followers])
  await raw.end()
})

async function scheduledChapter(storyId: string, n: number, at: string) {
  const now = new Date().toISOString()
  const c = await getRepo().insertChapter({ storyId, n, title: `Hẹn ${n}`, paragraphs: ['a'], now })
  await getRepo().scheduleChapter(c.id, at, now)
  return c.id
}

it('nhiều lượt cùng lúc: mỗi chương đăng một lần, mỗi người theo dõi đúng một thông báo', async () => {
  const repo = getRepo()
  const at = new Date(Date.now() - 60_000).toISOString()
  await repo.setFollowing('u-khac', STORY, true)
  const ids = [await scheduledChapter(STORY, 951, at), await scheduledChapter(STORY, 952, at)]
  // More calls than chapters, on several pool connections, so some must find the rows locked or already published.
  const counts = await Promise.all(Array.from({ length: 5 }, () => repo.publishDueChapters(new Date().toISOString())))
  expect(counts.reduce((a, b) => a + b, 0)).toBe(2)
  const { rows } = await raw.query<{ href: string; n: number }>(
    "select href, count(*)::int as n from notifications where user_id = 'u-khac' and href like $1 group by href order by href", [`/truyen/${saved.slug}/chuong/95%`])
  expect(rows).toEqual([{ href: `/truyen/${saved.slug}/chuong/951`, n: 1 }, { href: `/truyen/${saved.slug}/chuong/952`, n: 1 }])
  for (const id of ids) expect(await repo.findChapterById(id)).toMatchObject({ status: 'published', publishedAt: at, scheduledAt: null })
  expect((await repo.findStoryById(STORY))!.chapterCount).toBe(952)
  expect(await repo.publishDueChapters(new Date().toISOString())).toBe(0)
})

it('chương chưa tới giờ không đăng; truyện chưa duyệt đăng nhưng không gửi thông báo', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  const later = await scheduledChapter(STORY, 953, new Date(Date.now() + 3_600_000).toISOString())
  const story = await repo.insertStory({
    slug: TEMP_SLUG, title: 'Hẹn Giờ Chờ Duyệt', type: 'text', status: 'ongoing', translated: false, description: '', summary: '',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now, moderation: 'pending',
  })
  await repo.setFollowing('u-khac', story, true)
  const due = await scheduledChapter(story, 1, new Date(Date.now() - 60_000).toISOString())
  expect(await repo.publishDueChapters(new Date().toISOString())).toBe(1)
  expect((await repo.findChapterById(due))!.status).toBe('published')
  expect((await repo.findChapterById(later))!.status).toBe('scheduled')
  const { rows } = await raw.query("select 1 from notifications where user_id = 'u-khac' and href like $1", [`/truyen/${TEMP_SLUG}/%`])
  expect(rows).toHaveLength(0)
})

it('xóa chương trong lúc đăng hẹn giờ và đăng tay: không kẹt khóa, số chương khớp chương còn lại, không còn thông báo của chương đã xóa', async () => {
  const repo = getRepo()
  const at = new Date(Date.now() - 60_000).toISOString()
  await repo.setFollowing('u-khac', STORY, true)
  const gone = await scheduledChapter(STORY, 953, at)
  const kept = await scheduledChapter(STORY, 951, at)
  const manual = (await repo.insertChapter({ storyId: STORY, n: 952, title: 'Tay', paragraphs: ['a'], now: at })).id
  await Promise.all([repo.publishDueChapters(new Date().toISOString()), repo.deleteChapter(gone), repo.publishChapter(manual, new Date().toISOString()), repo.deleteChapter(gone)])
  expect(await repo.findChapterById(gone)).toBeNull()
  expect(await repo.findChapterById(kept)).toMatchObject({ status: 'published' })
  expect((await repo.findStoryById(STORY))!.chapterCount).toBe(952)
  const { rows } = await raw.query<{ href: string }>("select href from notifications where user_id = 'u-khac' and href = $1", [`/truyen/${saved.slug}/chuong/953`])
  expect(rows).toEqual([])
})

it('chủ truyện bị khóa: chương hẹn giờ không đăng, không báo ai; mở khóa thì đăng một lần, báo một lần; truyện của người khác vẫn đăng', async () => {
  const repo = getRepo()
  const at = new Date(Date.now() - 60_000).toISOString()
  const story = await repo.insertStory({
    slug: TEMP_SLUG, title: 'Hẹn Giờ Bị Khóa', type: 'text', status: 'ongoing', translated: false, description: '', summary: '',
    genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: at, moderation: 'approved',
  })
  await repo.setFollowing('u-khac', story, true)
  const stopped = await scheduledChapter(story, 1, at)
  const other = await scheduledChapter(STORY, 951, at)
  const notices = async () => (await raw.query<{ href: string }>("select href from notifications where user_id = 'u-khac' and href like $1", [`/truyen/${TEMP_SLUG}/%`])).rows
  // Set directly: banUser would also end the seeded person's sessions, which nothing here puts back.
  await raw.query("update \"user\" set banned_at = now() where id = 'u1'")
  expect(await repo.publishDueChapters(new Date().toISOString())).toBe(1)
  expect(await repo.findChapterById(other)).toMatchObject({ status: 'published' })
  expect(await repo.findChapterById(stopped)).toMatchObject({ status: 'scheduled', scheduledAt: at, publishedAt: null })
  expect(await notices()).toEqual([])

  await raw.query("update \"user\" set banned_at = null where id = 'u1'")
  const counts = await Promise.all(Array.from({ length: 3 }, () => repo.publishDueChapters(new Date().toISOString())))
  expect(counts.reduce((a, b) => a + b, 0)).toBe(1)
  expect(await repo.findChapterById(stopped)).toMatchObject({ status: 'published', publishedAt: at, scheduledAt: null })
  expect(await notices()).toEqual([{ href: `/truyen/${TEMP_SLUG}/chuong/1` }])
})
