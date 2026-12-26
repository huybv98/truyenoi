import { count, eq, inArray, like, sql } from 'drizzle-orm'
import { Client } from 'pg'
import { POST as auth } from '@/app/api/auth/[...all]/route'
import { DELETE as deleteMe, GET as getMe } from '@/app/api/v1/me/route'
import { GET as preview } from '@/app/api/v1/me/delete-preview/route'
import { db } from '@/server/db/client'
import { comments, copyrightClaims, follows, rateLimits, reviews, stories, user } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { deleteAccount } from '@/server/services/account'

// Real pool connections (no per-test rollback). Users and stories here are this file's own; deleting them drops the rest.
let cookieHeader = ''
vi.mock('next/headers', () => ({
  headers: async () => new Headers(cookieHeader ? { cookie: cookieHeader } : {}),
  cookies: async () => ({ get: () => undefined }),
}))

const ME = 'dx-toi'
const FRIEND = 'dx-ban'
const A = 'dx-a'
const B = 'dx-b'
const now = () => new Date().toISOString()
const writer = (id: string) => ({ id, name: id, avatarUrl: null })
const say = (storyId: string, by: string, parentId: string | null = null) => getRepo().insertComment({ storyId, parentId, user: writer(by), body: 'x', chapterN: null, createdAt: now() })
const rate = (storyId: string, by: string) => getRepo().saveReview({ storyId, user: writer(by), stars: 2, body: '', now: now() })

let blocker: Client
const addMe = () => db().insert(user).values({ id: ME, name: ME, email: `${ME}@example.com` })
beforeEach(async () => {
  blocker = new Client({ connectionString: process.env.DATABASE_URL })
  await blocker.connect()
  await addMe()
  await db().insert(user).values({ id: FRIEND, name: FRIEND, email: `${FRIEND}@example.com` })
  await db().insert(stories).values([A, B].map((id) => ({ id, slug: id, title: id, titleNorm: id, type: 'text' as const, status: 'ongoing' as const, ownerId: FRIEND, authorId: id, authorName: id, authorNorm: id })))
})
afterEach(async () => {
  cookieHeader = ''
  await blocker.query('rollback')
  await blocker.end()
  await db().delete(stories).where(inArray(stories.id, [A, B]))
  await db().delete(user).where(like(user.email, 'dx-%'))
  await db().delete(rateLimits).where(like(rateLimits.key, 'delete-account:%'))
})

async function waitForLockWaiters(n: number) {
  for (let i = 0; i < 200; i++) {
    const { rows: [r] } = await db().execute<{ n: number }>(sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)
    if (r.n >= n) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`timed out waiting for ${n} lock waiters`)
}
const gone = async () => (await getRepo().findUser(ME)) === null
async function expectCounts() {
  for (const id of [A, B]) {
    const [s] = await db().select().from(stories).where(eq(stories.id, id))
    const n = async (t: typeof comments | typeof follows | typeof reviews) => (await db().select({ n: count() }).from(t).where(eq(t.storyId, id)))[0].n
    expect({ id, commentCount: s.commentCount, followers: s.followers, ratingCount: s.ratingCount }).toEqual({ id, commentCount: await n(comments), followers: await n(follows), ratingCount: await n(reviews) })
  }
}
const isDeadlock = (r: PromiseSettledResult<unknown>) => r.status === 'rejected' && /deadlock/.test(String((r.reason as { cause?: unknown }).cause ?? r.reason))

it('hai yêu cầu xóa cùng lúc: một lần true, một lần false', async () => {
  await say(A, ME)
  expect((await Promise.all([getRepo().deleteAccount(ME), getRepo().deleteAccount(ME)])).sort()).toEqual([false, true])
  await expectCounts()
})

it('bình luận từ tab khác đang ghi dở ở truyện chưa từng dính tới: đợi nó xong rồi tính cả truyện đó', async () => {
  await blocker.query('begin')
  await blocker.query(`insert into comments (id, story_id, user_id, body) values ('dx-c', $1, $2, 'x')`, [B, ME])
  await blocker.query('update stories set comment_count = comment_count + 1 where id = $1', [B])
  const done = getRepo().deleteAccount(ME)
  await new Promise((resolve) => setTimeout(resolve, 150))
  expect(await gone()).toBe(false)
  await blocker.query('commit')
  expect(await done).toBe(true)
  await expectCounts()
})

it('bình luận ở truyện mới sau khi đã đọc danh sách truyện: đọc lại, không sót truyện nào', async () => {
  await say(A, ME)
  await blocker.query('begin')
  await blocker.query('select 1 from stories where id = $1 for update', [A])
  // The deletion has its list (A only) and waits for A; the comment on B commits meanwhile.
  const done = getRepo().deleteAccount(ME)
  await waitForLockWaiters(1)
  await say(B, ME)
  await blocker.query('commit')
  expect(await done).toBe(true)
  await expectCounts()
})

it('trong lúc xóa, chính họ và người khác vẫn bình luận, theo dõi, đánh giá, thích: không deadlock, số đếm khớp', async () => {
  const repo = getRepo()
  for (let i = 0; i < 15; i++) {
    if (i) await addMe()
    const root = await say(A, ME)
    const other = await say(A, FRIEND)
    await repo.setFollowing(ME, A, true)
    await rate(A, ME)
    await repo.setLike(other.id, ME, true)
    const results = await Promise.allSettled([
      repo.deleteAccount(ME),
      say(A, FRIEND, root.id), say(A, ME, other.id), say(B, ME), repo.setFollowing(ME, A, false), repo.setFollowing(ME, B, true),
      rate(A, ME), rate(A, FRIEND), repo.setLike(other.id, FRIEND, true), repo.setLike(other.id, ME, false),
    ])
    expect(results.filter(isDeadlock)).toEqual([])
    expect(results[0]).toEqual({ status: 'fulfilled', value: true })
    expect(await gone()).toBe(true)
    await expectCounts()
    const { rows: [l] } = await db().execute<{ likes: number; n: number }>(sql`select likes, (select count(*)::int from comment_likes where comment_id = ${other.id}) as n from comments where id = ${other.id}`)
    expect(l.likes).toBe(l.n)
  }
}, 60_000)

// Holds the deletion midway: it has its stories and the user, and waits for this review row before it reaches comments and follows.
async function pausedDeletion(): Promise<boolean> {
  await rate(B, ME)
  await blocker.query('begin')
  await blocker.query('select 1 from reviews where user_id = $1 for update', [ME])
  return getRepo().deleteAccount(ME)
}

it('bỏ theo dõi từ tab khác giữa lúc xóa: không khóa chéo', async () => {
  await getRepo().setFollowing(ME, A, true)
  const done = pausedDeletion()
  await waitForLockWaiters(1)
  const unfollow = getRepo().setFollowing(ME, A, false)
  await waitForLockWaiters(2)
  await blocker.query('commit')
  expect(await Promise.allSettled([done, unfollow])).toEqual([{ status: 'fulfilled', value: true }, { status: 'fulfilled', value: undefined }])
  await expectCounts()
})

it('người khác trả lời bình luận sắp mất giữa lúc xóa: báo bình luận không còn, không khóa chéo', async () => {
  const root = await say(A, ME)
  const done = pausedDeletion()
  await waitForLockWaiters(1)
  const reply = say(A, FRIEND, root.id)
  await waitForLockWaiters(2)
  await blocker.query('commit')
  expect(await Promise.allSettled([done, reply])).toEqual([{ status: 'fulfilled', value: true }, { status: 'rejected', reason: expect.objectContaining({ status: 404 }) }])
  await expectCounts()
})

it('bỏ thích từ tab khác giữa lúc xóa, ở bình luận chính mình đã thích: không khóa chéo', async () => {
  const other = await say(A, FRIEND)
  await getRepo().setLike(other.id, ME, true)
  const done = pausedDeletion()
  await waitForLockWaiters(1)
  const unlike = getRepo().setLike(other.id, ME, false)
  await waitForLockWaiters(2)
  await blocker.query('commit')
  expect(await Promise.allSettled([done, unlike])).toEqual([{ status: 'fulfilled', value: true }, { status: 'fulfilled', value: 0 }])
})

it('được đặt làm quản trị giữa lúc kiểm và lúc xóa: 409, không xóa gì', async () => {
  await say(A, ME)
  await blocker.query('begin')
  await blocker.query('select 1 from stories where id = $1 for update', [A])
  // The service has read "reader" and the deletion waits for the story when the role changes.
  const done = deleteAccount({ id: ME, name: ME, email: `${ME}@example.com`, avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }, { confirmEmail: `${ME}@example.com` })
  await waitForLockWaiters(1)
  await getRepo().updateUser(ME, { role: 'admin' })
  await blocker.query('commit')
  await expect(done).rejects.toMatchObject({ status: 409, code: 'CONFLICT', message: 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.' })
  expect(await gone()).toBe(false)
  expect((await getRepo().findStoryById(A))!.commentCount).toBe(1)
  await expectCounts()
})

it('ai đó giữ dòng user rồi mới cần dòng truyện (đăng chương hẹn giờ báo người theo dõi): xóa nhường, không khóa chéo', async () => {
  await say(A, ME)
  await blocker.query('begin')
  await blocker.query('select 1 from "user" where id = $1 for key share', [ME])
  const done = getRepo().deleteAccount(ME)
  await new Promise((resolve) => setTimeout(resolve, 150))
  await blocker.query('select 1 from stories where id = $1 for update', [A])
  await blocker.query('commit')
  expect(await done).toBe(true)
  await expectCounts()
})

it('gộp truyện cùng lúc: không khóa chéo, không sót số đếm', async () => {
  const repo = getRepo()
  await say(A, ME)
  await say(B, ME)
  await say(A, FRIEND)
  for (const id of [ME, FRIEND]) await repo.setFollowing(id, A, true)
  // The merge stops while copying FRIEND's follow, after it has locked its stories.
  await blocker.query('begin')
  await blocker.query('select 1 from "user" where id = $1 for update', [FRIEND])
  const merged = repo.mergeStory(A, B)
  await waitForLockWaiters(1)
  const done = repo.deleteAccount(ME)
  await waitForLockWaiters(2)
  // Longer than deadlock_timeout, so in a lock cycle the merge would be the one Postgres stops.
  await new Promise((resolve) => setTimeout(resolve, 1200))
  await blocker.query('commit')
  expect(await Promise.allSettled([merged, done])).toEqual([{ status: 'fulfilled', value: undefined }, { status: 'fulfilled', value: true }])
  const [s] = await db().select().from(stories).where(eq(stories.id, B))
  expect([s.commentCount, s.followers]).toEqual([1, 1])
})

it('deadlock với một thao tác quản trị: tự thử lại và xóa xong', async () => {
  // decideClaim locks the claim, then its story; the deletion holds the story and clears the claim's sender.
  await say(A, ME)
  await db().insert(copyrightClaims).values({ id: 'dx-kn', storyId: A, userId: ME, name: 'x', email: 'x@example.com', description: 'x' })
  await blocker.query('begin')
  await blocker.query(`update copyright_claims set status = 'dismissed' where id = 'dx-kn'`)
  const done = getRepo().deleteAccount(ME)
  await waitForLockWaiters(1)
  await blocker.query('select 1 from stories where id = $1 for update', [A])
  await blocker.query('commit')
  expect(await done).toBe(true)
  expect(await getRepo().findClaim('dx-kn')).toMatchObject({ userId: null, status: 'dismissed' })
  await expectCounts()
})

describe('qua API với phiên thật', () => {
  const SITE = 'http://localhost:3000'
  const EMAIL = 'dx-phien@example.com'
  const PASSWORD = 'matkhau-cu-1'
  const call = (path: string, body: unknown, cookie = '') =>
    auth(new Request(`${SITE}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, ...(cookie && { cookie }) }, body: JSON.stringify(body) }))
  const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  const del = (body: unknown, origin = SITE) => deleteMe(new Request(`${SITE}/api/v1/me`, { method: 'DELETE', headers: { origin }, body: JSON.stringify(body) }))

  it('trang lạ 403, email sai 400, đúng 204; mọi phiên chết, đăng xuất dọn cookie cũ, đăng nhập lại 401, gọi lại 401', async () => {
    const first = await call('/sign-up/email', { name: 'Thử', email: EMAIL, password: PASSWORD })
    expect(first.status).toBe(200)
    const second = cookiesOf(await call('/sign-in/email', { email: EMAIL, password: PASSWORD }))
    cookieHeader = cookiesOf(first)
    expect((await del({ confirmEmail: EMAIL }, 'https://evil.example')).status).toBe(403)
    const wrong = await del({ confirmEmail: 'khac@example.com' })
    expect([wrong.status, (await wrong.json()).error.fields]).toEqual([400, { confirmEmail: 'Email không khớp với tài khoản' }])
    expect((await del({})).status).toBe(400)
    expect((await getMe()).status).toBe(200)

    expect((await del({ confirmEmail: EMAIL })).status).toBe(204)
    for (const c of [cookieHeader, second]) {
      cookieHeader = c
      expect((await getMe()).status).toBe(401)
      expect((await preview()).status).toBe(401)
      expect((await del({ confirmEmail: EMAIL })).status).toBe(401)
    }
    // What the page does next: sign-out still answers a session that no longer exists, and expires its cookie.
    const out = await call('/sign-out', {}, second)
    expect(out.status).toBe(200)
    expect(out.headers.getSetCookie().some((c) => /session_token=;/.test(c) && /Max-Age=0/i.test(c))).toBe(true)
    expect((await call('/sign-in/email', { email: EMAIL, password: PASSWORD })).status).toBe(401)
  })

  it('quá 5 lần mỗi giờ: 429', async () => {
    cookieHeader = cookiesOf(await call('/sign-up/email', { name: 'Thử', email: EMAIL, password: PASSWORD }))
    for (let i = 0; i < 5; i++) expect((await del({ confirmEmail: 'sai' })).status).toBe(400)
    expect((await del({ confirmEmail: EMAIL })).status).toBe(429)
    expect((await getMe()).status).toBe(200)
  })
})
