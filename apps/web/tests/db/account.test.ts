import { count, eq, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import {
  account, authorApplications, chapterReports, chapters, commentLikes, commentReports, comments, copyrightClaims, follows, notifications, pushDevices, pushSubscriptions,
  readingProgress, reviewReports, reviews, session, stories, storyReports, uploads, user, userBlocks, userReports, verification,
} from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// ME is an author with a row in every table that refers to a user; T is someone else's story, FRIEND and OTHER other people.
const ME = 'xoa-toi'
const FRIEND = 'u-lam-nhi'
const OTHER = 'u-khac'
const T = 'mua-ha-id'
const MINE = 'xoa-truyen'
const KEYS = { cover: 'cover/xoa.webp', banner: 'banner/xoa.webp', page: 'page/xoa.webp', audio: 'audio/xoa.mp3', avatar: 'avatar/xoa.webp' }
const at = new Date('2026-12-20T00:00:00Z')
const now = at.toISOString()

const writer = (id: string) => ({ id, name: id, avatarUrl: null })
const say = async (storyId: string, by: string, parentId: string | null = null) =>
  (await getRepo().insertComment({ storyId, parentId, user: writer(by), body: 'x', chapterN: null, createdAt: now })).id
const rate = (storyId: string, by: string, stars: number) => getRepo().saveReview({ storyId, user: writer(by), stars, body: '', now })
const claim = (o: Partial<typeof copyrightClaims.$inferInsert> & { id: string }) => ({ storyId: T, userId: OTHER, name: 'Người gửi', email: 'gui@example.com', description: 'mô tả', createdAt: at, ...o })

// Every foreign key to user, from the catalog, so a table added later shows up here by itself.
async function userRefs(): Promise<{ ref: string; rows: number }[]> {
  const { rows } = await db().execute<{ t: string; c: string }>(sql`select k.conrelid::regclass::text as t, a.attname as c
    from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = '"user"'::regclass order by 1, 2`)
  const out = []
  for (const { t, c } of rows) {
    const { rows: [r] } = await db().execute<{ n: number }>(sql`select count(*)::int as n from ${sql.raw(t)} where ${sql.identifier(c)} = ${ME}`)
    out.push({ ref: `${t}.${c}`, rows: r.n })
  }
  return out
}

async function scene() {
  const repo = getRepo()
  await db().insert(user).values({ id: ME, name: 'Sắp Xóa', email: 'sap-xoa@example.com', role: 'author', avatarKey: KEYS.avatar, mutedUntil: at, digestAt: at })
  await db().insert(session).values({ id: 'xoa-phien', token: 'xoa-token', userId: ME, expiresAt: new Date('2030-01-01') })
  await db().insert(account).values({ id: 'xoa-acc', accountId: 'g', providerId: 'google', userId: ME })
  await db().insert(verification).values([
    { id: 'xoa-v1', identifier: 'reset-password:abc', value: ME, expiresAt: new Date('2030-01-01') },
    { id: 'xoa-v2', identifier: 'oauth', value: JSON.stringify({ link: { email: 'sap-xoa@example.com', userId: ME } }), expiresAt: new Date('2030-01-01') },
    { id: 'xoa-v3', identifier: 'reset-password:def', value: OTHER, expiresAt: new Date('2030-01-01') },
  ])
  await db().insert(uploads).values((Object.keys(KEYS) as (keyof typeof KEYS)[]).map((kind) => ({ key: KEYS[kind], ownerId: ME, kind, sizeBytes: 10, status: 'attached' as const })))
  await db().insert(uploads).values({ key: 'page/xoa-cho.webp', ownerId: ME, kind: 'page', sizeBytes: 10 })

  // The author's own story, with other people's rows on it.
  await db().insert(stories).values({ id: MINE, slug: MINE, title: 'x', titleNorm: 'x', type: 'text', status: 'ongoing', ownerId: ME, authorId: 'a-x', authorName: 'x', authorNorm: 'x', coverKey: KEYS.cover, bannerKey: KEYS.banner })
  const ch = await repo.insertChapter({ storyId: MINE, n: 1, title: 'c', pages: [{ key: KEYS.page, width: 1, height: 1 }], now })
  await repo.setChapterAudio(ch.id, { key: KEYS.audio, durationSec: 1, sizeBytes: 10, narrator: 'x' }, now)
  await repo.publishChapter(ch.id, now)
  const guest = await say(MINE, FRIEND)
  await repo.setLike(guest, OTHER, true)
  await rate(MINE, FRIEND, 5)
  await repo.setFollowing(FRIEND, MINE, true)

  // On someone else's story: roots and replies both ways, likes, reports, a review, a follow, progress.
  const myRoot = await say(T, ME)
  const underMine = await say(T, FRIEND, myRoot)
  const theirRoot = await say(T, FRIEND)
  const myReply = await say(T, ME, theirRoot)
  for (const u of [ME, OTHER]) await repo.setLike(theirRoot, u, true)
  await repo.setLike(myRoot, FRIEND, true)
  await repo.setLike(myRoot, ME, true)
  await repo.setLike(underMine, ME, true)
  await db().insert(commentReports).values([{ commentId: theirRoot, userId: ME, reason: 'x' }, { commentId: myRoot, userId: FRIEND, reason: 'x' }])
  await rate(T, ME, 1)
  const theirs = await rate(T, OTHER, 4)
  const mine = (await repo.findReview(T, ME))!
  await db().insert(reviewReports).values([{ reviewId: theirs.id, userId: ME, reason: 'x' }, { reviewId: mine.id, userId: OTHER, reason: 'x' }])
  for (const u of [ME, FRIEND]) await repo.setFollowing(u, T, true)
  await db().insert(readingProgress).values({ userId: ME, storyId: T, readN: 1 })
  const [c] = await db().select({ id: chapters.id }).from(chapters).where(eq(chapters.storyId, T)).limit(1)
  await db().insert(chapterReports).values({ chapterId: c.id, userId: ME, reason: 'typo' })
  await db().insert(storyReports).values({ storyId: T, userId: ME, reason: 'spam' })
  await db().insert(userReports).values([{ reportedId: OTHER, userId: ME, reason: 'spam' }, { reportedId: ME, userId: OTHER, reason: 'spam' }, { reportedId: OTHER, userId: FRIEND, reason: 'spam' }])

  await db().insert(userBlocks).values([{ userId: ME, blockedId: OTHER }, { userId: OTHER, blockedId: ME }])
  await db().insert(pushSubscriptions).values({ endpoint: 'https://fcm.googleapis.com/xoa', userId: ME, sessionId: 'xoa-phien', p256dh: 'x', auth: 'x' })
  await db().insert(pushDevices).values({ token: 'ExponentPushToken[xoa]', userId: ME, sessionId: 'xoa-phien', platform: 'ios' })
  await db().insert(notifications).values({ id: 'xoa-n', userId: ME, kind: 'system', text: 'x', href: '/' })
  await db().insert(authorApplications).values([
    { id: 'xoa-don', userId: ME, penName: 'x', intro: 'x' },
    { id: 'xoa-don-khac', userId: OTHER, penName: 'x', intro: 'x', status: 'approved', decidedAt: at, decidedBy: ME },
  ])
  await db().insert(copyrightClaims).values([
    claim({ id: 'kn-gui', userId: ME, name: 'Sắp Xóa', email: 'sap-xoa@example.com' }),
    claim({ id: 'kn-xu-ly', status: 'dismissed', decidedAt: at, decidedBy: ME }),
    claim({ id: 'kn-truyen-toi', storyId: MINE }),
  ])
  return { myRoot, underMine, theirRoot, myReply, guest, chapterId: ch.id }
}

const storyOf = async (id: string) => (await db().select().from(stories).where(eq(stories.id, id)))[0]
const statusOf = async (keys: string[]) => Object.fromEntries((await getRepo().findUploads(keys)).map((u) => [u.key, u.status]))
const rowsIn = async (t: typeof comments | typeof follows, storyId: string) => (await db().select({ n: count() }).from(t).where(eq(t.storyId, storyId)))[0].n

it('mọi khóa ngoại trỏ tới user đều có dòng trong cảnh này, và đều không chặn việc xóa', async () => {
  await scene()
  expect((await userRefs()).filter((r) => r.rows === 0)).toEqual([])
  expect(await getRepo().deleteAccount(ME)).toBe(true)
  expect((await userRefs()).filter((r) => r.rows > 0)).toEqual([])
})

it('xóa user, phiên, tiến độ, theo dõi, bình luận, đánh giá, thông báo, thiết bị push, danh sách chặn', async () => {
  const s = await scene()
  expect(await getRepo().deleteAccount(ME)).toBe(true)
  expect(await db().select().from(user).where(eq(user.id, ME))).toEqual([])
  for (const t of [session, account, readingProgress, follows, comments, reviews, notifications, pushSubscriptions, pushDevices, commentLikes, commentReports, reviewReports, chapterReports, storyReports, authorApplications] as const) {
    expect(await db().select({ n: count() }).from(t).where(eq(t.userId, ME))).toEqual([{ n: 0 }])
  }
  // The reports this person sent and the ones about them are gone; the one between two others stays.
  expect(await db().select({ about: userReports.reportedId, by: userReports.userId }).from(userReports)).toEqual([{ about: OTHER, by: FRIEND }])
  expect(await getRepo().listBlocked(OTHER)).toEqual([])
  // Reset tokens and account-link states name the user in value only, without a foreign key.
  expect((await db().select({ id: verification.id }).from(verification).where(sql`${verification.id} like 'xoa-v%'`)).map((v) => v.id)).toEqual(['xoa-v3'])
  // Other people keep theirs.
  expect(await getRepo().findComment(s.theirRoot)).not.toBeNull()
  expect(await getRepo().isFollowing(FRIEND, T)).toBe(true)
  expect((await db().select({ by: authorApplications.decidedBy, status: authorApplications.status }).from(authorApplications).where(eq(authorApplications.id, 'xoa-don-khac')))).toEqual([{ by: null, status: 'approved' }])
})

it('không có người đó: false, không đổi gì', async () => {
  const users = (await db().select({ n: count() }).from(user))[0].n
  expect(await getRepo().deleteAccount('khong-co')).toBe(false)
  expect((await db().select({ n: count() }).from(user))[0].n).toBe(users)
})

it('truyện người khác: commentCount, rating, ratingCount, followers và likes của bình luận tính lại đúng', async () => {
  const s = await scene()
  await getRepo().deleteAccount(ME)
  const t = await storyOf(T)
  const stars = (await db().select({ stars: reviews.stars }).from(reviews).where(eq(reviews.storyId, T))).map((r) => r.stars)
  expect(t.commentCount).toBe(await rowsIn(comments, T))
  expect(t.followers).toBe(await rowsIn(follows, T))
  expect(t.ratingCount).toBe(stars.length)
  expect(t.rating).toBeCloseTo(stars.reduce((a, b) => a + b, 0) / stars.length, 10)
  expect((await getRepo().findComment(s.theirRoot))!.likes).toBe(1)
})

it('truyện không dính tới người đó giữ nguyên mọi số', async () => {
  await scene()
  const before = await storyOf('long-vuong-id')
  await getRepo().deleteAccount(ME)
  expect(await storyOf('long-vuong-id')).toEqual(before)
})

it('người duy nhất đánh giá truyện bị xóa: điểm về 0, không phải null', async () => {
  await scene()
  await db().insert(stories).values({ id: 'xoa-khac', slug: 'xoa-khac', title: 'x', titleNorm: 'x', type: 'text', status: 'ongoing', ownerId: OTHER, authorId: 'a-y', authorName: 'y', authorNorm: 'y' })
  await rate('xoa-khac', ME, 3)
  await getRepo().deleteAccount(ME)
  expect(await storyOf('xoa-khac')).toMatchObject({ rating: 0, ratingCount: 0, commentCount: 0, followers: 0 })
})

it('bình luận gốc bị xóa kéo theo trả lời của người khác, commentCount khớp số dòng còn lại', async () => {
  const s = await scene()
  const before = await rowsIn(comments, T)
  await getRepo().deleteAccount(ME)
  for (const id of [s.myRoot, s.underMine, s.myReply]) expect(await getRepo().findComment(id)).toBeNull()
  expect(await rowsIn(comments, T)).toBe(before - 3)
  expect((await storyOf(T)).commentCount).toBe(before - 3)
})

it('truyện của tác giả bị xóa cùng chương; ảnh, audio, bìa, banner và avatar thành orphaned', async () => {
  const s = await scene()
  await getRepo().deleteAccount(ME)
  expect(await storyOf(MINE)).toBeUndefined()
  expect(await getRepo().findChapterById(s.chapterId)).toBeNull()
  expect(await getRepo().findComment(s.guest)).toBeNull()
  expect(await statusOf(Object.values(KEYS))).toEqual(Object.fromEntries(Object.values(KEYS).map((k) => [k, 'orphaned'])))
  // A file never attached stays pending; the daily cleanup takes it after 24 hours.
  expect(await statusOf(['page/xoa-cho.webp'])).toEqual({ 'page/xoa-cho.webp': 'pending' })
})

it('khiếu nại bản quyền còn lại với userId null', async () => {
  await scene()
  await getRepo().deleteAccount(ME)
  expect(await getRepo().findClaim('kn-gui')).toEqual({
    id: 'kn-gui', storyId: T, userId: null, name: 'Sắp Xóa', email: 'sap-xoa@example.com', description: 'mô tả', evidenceUrl: null, status: 'open', createdAt: now, decidedAt: null, decidedBy: null,
  })
  expect(await getRepo().findClaim('kn-xu-ly')).toMatchObject({ userId: OTHER, status: 'dismissed', decidedAt: now, decidedBy: null })
  // A claim against the author's own story goes with the story, as when it is deleted alone.
  expect(await getRepo().findClaim('kn-truyen-toi')).toBeNull()
})

it('một bước lỗi thì không gì bị xóa', async () => {
  const s = await scene()
  const before = [await userRefs(), await storyOf(T), await storyOf(MINE), await statusOf(Object.values(KEYS)), await getRepo().findComment(s.theirRoot)]
  // A reference that forbids deleting the user row: it fails after the stories, comments and reviews are already gone.
  await db().execute(sql`create table xoa_giu (user_id text references "user"(id))`)
  await db().execute(sql`insert into xoa_giu values (${ME})`)
  await expect(getRepo().deleteAccount(ME)).rejects.toThrow()
  await db().execute(sql`drop table xoa_giu`)
  expect([await userRefs(), await storyOf(T), await storyOf(MINE), await statusOf(Object.values(KEYS)), await getRepo().findComment(s.theirRoot)]).toEqual(before)
  expect(await getRepo().findChapterById(s.chapterId)).not.toBeNull()
})
