import { PRESETS } from '@truyenoi/api/story-query'
import { vnDay } from '@/lib/vn-day'
import { pgRepo } from '@/server/db/repo'
import { mockRepo, resetMockState } from '@/server/mock/repo'

// Same seeded data, same answers from both repos: tie order included.
beforeEach(resetMockState)

const sorts = ['updated', 'newest', 'views', 'rating'] as const
it.each(Object.keys(PRESETS))('preset %s cho cùng danh sách', async (k) => {
  for (const sort of sorts) {
    const f = { ...PRESETS[k as keyof typeof PRESETS].query }
    const a = await mockRepo.queryStories(f, sort, { page: 1, pageSize: 50 })
    const b = await pgRepo.queryStories(f, sort, { page: 1, pageSize: 50 })
    expect(b.rows.map((s) => s.slug)).toEqual(a.rows.map((s) => s.slug)); expect(b.total).toBe(a.total)
  }
})
it('xếp hạng theo khoảng ngày cho cùng danh sách và cùng số lượt', async () => {
  const pick = (r: { rows: { slug: string; periodViews?: number }[]; total: number }) => [r.rows.map((s) => [s.slug, s.periodViews]), r.total]
  for (const back of [0, 6, 29]) {
    const since = vnDay(new Date(), back)
    for (const [f, p] of [[{}, { page: 1, pageSize: 50 }], [{}, { page: 2, pageSize: 50 }], [{ type: 'comic' as const }, { page: 2, pageSize: 7 }]] as const) {
      expect(pick(await pgRepo.queryStories(f, 'views', p, since))).toEqual(pick(await mockRepo.queryStories(f, 'views', p, since)))
    }
  }
})
it('tìm chương theo số và theo tên giống nhau', async () => {
  for (const q of ['31', 'chuong', 'CHƯƠNG 1']) for (const sort of ['asc', 'desc'] as const) {
    const a = await mockRepo.listChapterPage('kiem-tam-id', { q, sort, page: 2, pageSize: 50 })
    expect((await pgRepo.listChapterPage('kiem-tam-id', { q, sort, page: 2, pageSize: 50 })).rows.map((c) => c.n)).toEqual(a.rows.map((c) => c.n))
  }
})

it('lọc khác, trang 2, và dòng truyện giống hệt', async () => {
  const filters = [{ q: 'kiem' }, { q: 'nhom' }, { genres: ['hai-huoc', 'doi-thuong'] }, { author: 'Lăng Vân' }, { minChapters: 100, maxChapters: 400 }]
  for (const f of filters) for (const sort of sorts) {
    const a = await mockRepo.queryStories(f, sort, { page: 2, pageSize: 7 })
    const b = await pgRepo.queryStories(f, sort, { page: 2, pageSize: 7 })
    expect(b.rows.map((s) => s.slug)).toEqual(a.rows.map((s) => s.slug)); expect(b.total).toBe(a.total)
  }
  const [a, b] = await Promise.all([mockRepo.findStoryBySlug('kiem-tam-van-dao'), pgRepo.findStoryBySlug('kiem-tam-van-dao')])
  // URLs differ by design (mock assets vs media base URL); every other StoryRow field must match. Mock rows also carry seed-only fields.
  const strip = ({ coverUrl, bannerUrl, coverKey, genres, ...rest }: NonNullable<typeof a>) => ({ ...rest, genres: genres.map((g) => g.slug).sort(), urls: [coverUrl, bannerUrl, coverKey].map(Boolean) })
  expect(strip(a!)).toMatchObject(strip(b!))
})
it('truyện 18+: danh sách, liên quan, bình luận gần đây và cài đặt người dùng giống nhau', async () => {
  const slugs = (r: { rows: { slug: string; adult: boolean }[]; total: number }) => [r.rows.map((s) => [s.slug, s.adult]), r.total]
  for (const showAdult of [undefined, false, true]) for (const sort of sorts) {
    for (const p of [{ page: 1, pageSize: 50 }, { page: 2, pageSize: 50 }]) {
      expect(slugs(await pgRepo.queryStories({ showAdult }, sort, p))).toEqual(slugs(await mockRepo.queryStories({ showAdult }, sort, p)))
    }
    expect(slugs(await pgRepo.queryStories({ showAdult, q: 'huyet' }, sort, { page: 1, pageSize: 50 }))).toEqual(slugs(await mockRepo.queryStories({ showAdult, q: 'huyet' }, sort, { page: 1, pageSize: 50 })))
  }
  for (const on of [false, true]) {
    expect((await pgRepo.relatedStories('tho-san-id', 10, on)).map((s) => s.slug)).toEqual((await mockRepo.relatedStories('tho-san-id', 10, on)).map((s) => s.slug))
  }
  for (const r of [mockRepo, pgRepo]) {
    await r.insertComment({ storyId: 'huyet-nguyet-id', parentId: null, user: { id: 'u1', name: 'Minh An', avatarUrl: null }, body: 'x', chapterN: null, createdAt: '2026-12-13T00:00:00.000Z' })
    await r.setShowAdult('u-kiem-khach', true)
  }
  const recent = async (r: typeof pgRepo, on?: boolean) => (await r.listRecentComments(20, on)).map((c) => [c.storyId, c.body, c.createdAt])
  for (const on of [undefined, true]) expect(await recent(pgRepo, on)).toEqual(await recent(mockRepo, on))
  for (const id of ['u-kiem-khach', 'u1']) expect(await pgRepo.findUser(id)).toEqual(await mockRepo.findUser(id))
})
it('cài đặt đọc: bỏ bản cũ hơn, giữ phần không gửi, findUser giống nhau', async () => {
  const text = { fontSize: 22, font: 'sans' as const, lineHeight: 2.1 as const, bg: 'black' as const, width: 'full' as const }
  const comic = { gap: true, quality: 'save' as const, bg: 'white' as const, width: 'lg' as const, mode: 'page' as const, direction: 'rtl' as const }
  const run = async (r: typeof pgRepo) => [
    await r.saveReaderSettings('u1', { text, updatedAt: '2026-12-13T10:00:00.000Z' }),
    await r.saveReaderSettings('u1', { comic, updatedAt: '2026-12-13T09:00:00.000Z' }), // no comic stored yet: written
    await r.saveReaderSettings('u1', { comic: { ...comic, gap: false }, updatedAt: '2026-12-13T08:00:00.000Z' }), // older than the stored comic: ignored
    await r.saveReaderSettings('u1', { comic, updatedAt: '2026-12-13T10:00:00.000Z' }), // same time: written
    await r.saveReaderSettings('u1', { text: { ...text, fontSize: 14 }, updatedAt: '2026-12-13T11:00:00.000Z' }),
    await r.saveReaderSettings('u1', { text: { ...text, fontSize: 15 }, textUpdatedAt: '2026-12-13T10:30:00.000Z', updatedAt: '2026-12-13T12:00:00.000Z' }), // part time wins: ignored
    await r.saveReaderSettings('u1', { comic: { ...comic, mode: 'scroll' }, comicUpdatedAt: '2026-12-13T10:30:00.000Z', updatedAt: '2026-12-13T10:30:00.000Z' }), // newer than the stored comic: written
    await r.findUser('u1'), await r.findUser('u-khac'),
  ]
  expect(await run(pgRepo)).toEqual(await run(mockRepo))
})
it('truyện liên quan, gợi ý tác giả, truyện trùng giống nhau', async () => {
  for (const id of ['kiem-tam-id', 'hai-tac-id', 'gen-7-id']) {
    expect((await pgRepo.relatedStories(id, 10)).map((s) => s.slug)).toEqual((await mockRepo.relatedStories(id, 10)).map((s) => s.slug))
  }
  for (const nq of ['nhom', 'an', 'v']) expect(await pgRepo.searchAuthors(nq, 10)).toEqual(await mockRepo.searchAuthors(nq, 10))
  const pairs = async (r: typeof pgRepo) => (await r.duplicatePairs()).map((p) => [p.story.slug, p.original.slug])
  expect(await pairs(pgRepo)).toEqual(await pairs(mockRepo))
})
it('truyện cùng tên giống nhau', async () => {
  for (const [titleNorm, type] of [['mua ha nam ay', 'text'], ['mua ha nam ay', 'comic'], ['mua ha', 'text']] as const) {
    const run = async (r: typeof pgRepo) => (await r.sameTitleStories({ titleNorm, type, viewer: { id: 'u-khac', role: 'author' }, limit: 5 })).map((s) => s.slug)
    expect(await run(pgRepo)).toEqual(await run(mockRepo))
  }
})
it('đổi tên tác giả: lọc, tìm và gợi ý theo tên mới giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    await r.updateStory('kiem-tam-id', { author: { id: 'a-nhom-thu-ten', name: 'Nhóm Thử Tên' } })
    const list = async (f: { q?: string; author?: string }) => (await r.queryStories(f, 'updated', { page: 1, pageSize: 20 })).rows.map((s) => [s.slug, s.author])
    return [await list({ author: 'Nhóm Thử Tên' }), await list({ q: 'thu ten' }), await list({ author: 'a-nhom-thu-ten' }), await r.searchAuthors('nhom thu', 10)]
  }
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg[3]).toEqual([{ id: 'a-nhom-thu-ten', name: 'Nhóm Thử Tên' }])
})
it('chương: danh sách tác giả, mới nhất, kề, audio', async () => {
  const pick = (c: { n: number; title: string; status: string; audio: { durationSec: number; sizeBytes: number; narrator: string } | null }) =>
    [c.n, c.title, c.status, c.audio && [c.audio.durationSec, c.audio.sizeBytes, c.audio.narrator]]
  const a = await mockRepo.listAuthorChapterPage('long-vuong-id', { page: 3, pageSize: 20 })
  const b = await pgRepo.listAuthorChapterPage('long-vuong-id', { page: 3, pageSize: 20 })
  expect(b.rows.map(pick)).toEqual(a.rows.map(pick)); expect(b.total).toBe(a.total)
  expect((await pgRepo.latestChapters('hai-tac-id', 5)).map(pick)).toEqual((await mockRepo.latestChapters('hai-tac-id', 5)).map(pick))
  for (const [n, audioOnly] of [[1, false], [3, true], [500, true], [250, false]] as const) {
    expect(await pgRepo.chapterNeighbours('kiem-tam-id', n, audioOnly)).toEqual(await mockRepo.chapterNeighbours('kiem-tam-id', n, audioOnly))
  }
})
it('bình luận theo trang và bình luận gần đây giống nhau', async () => {
  for (const sort of ['new', 'top'] as const) {
    const a = await mockRepo.listCommentPage('kiem-tam-id', { sort, viewerId: 'u1', page: 1, pageSize: 3 })
    const b = await pgRepo.listCommentPage('kiem-tam-id', { sort, viewerId: 'u1', page: 1, pageSize: 3 })
    expect(b).toEqual(a)
  }
  expect(await pgRepo.listRecentComments(10)).toEqual(await mockRepo.listRecentComments(10))
  for (const o of [{ chapterN: 312, viewerId: null }, { viewerId: 'u1' }]) expect(await pgRepo.countComments('kiem-tam-id', o)).toBe(await mockRepo.countComments('kiem-tam-id', o))
})
it('người dùng, tiến độ, theo dõi, đếm quản trị giống nhau', async () => {
  for (const o of [{ page: 1, pageSize: 20 }, { nq: 'a', page: 2, pageSize: 3 }, { role: 'reader' as const, page: 1, pageSize: 50 }]) {
    expect(await pgRepo.queryUsers(o)).toEqual(await mockRepo.queryUsers(o))
  }
  const sortById = <T extends { storyId: string }>(xs: T[]) => [...xs].sort((x, y) => x.storyId.localeCompare(y.storyId))
  expect(sortById(await pgRepo.listProgress('u1'))).toEqual(sortById(await mockRepo.listProgress('u1')))
  expect((await pgRepo.listFollowing('u1')).sort()).toEqual((await mockRepo.listFollowing('u1')).sort())
  expect(await pgRepo.adminCounts()).toEqual(await mockRepo.adminCounts())
})
it('khóa bình luận hiện ở danh sách người dùng, gỡ khóa giống nhau', async () => {
  const until = '2099-01-01T00:00:00.000Z'
  const rows = async (r: typeof pgRepo) => (await r.queryUsers({ page: 1, pageSize: 50 })).rows
  for (const r of [mockRepo, pgRepo]) {
    const c = (await r.queryReports({ page: 1, pageSize: 10 })).rows.find((x) => x.kind === 'comment')!
    await r.hideReported('comment', c.id, until)
  }
  expect(await rows(pgRepo)).toEqual(await rows(mockRepo))
  expect((await rows(pgRepo)).some((u) => u.mutedUntil === until)).toBe(true)
  const id = (await rows(pgRepo)).find((u) => u.mutedUntil)!.id
  for (const r of [mockRepo, pgRepo]) expect(await r.updateUser(id, { mutedUntil: null })).toMatchObject({ id, mutedUntil: null })
  expect(await rows(pgRepo)).toEqual(await rows(mockRepo))
  expect(await pgRepo.updateUser('khong-co', { mutedUntil: null })).toBeNull()
})
it('khóa tài khoản hiện ở danh sách người dùng giống nhau', async () => {
  const at = '2026-12-29T01:02:03.000Z'
  const rows = async (r: typeof pgRepo) => (await r.queryUsers({ page: 1, pageSize: 50 })).rows
  for (const r of [mockRepo, pgRepo]) {
    expect(await r.banUser('u-duc-huy', at)).toBe(true)
    expect(await r.banUser('khong-co', at)).toBe(false)
  }
  expect((await rows(pgRepo)).filter((u) => u.bannedAt).map((u) => [u.id, u.bannedAt])).toEqual([['u-duc-huy', at]])
  expect(await rows(pgRepo)).toEqual(await rows(mockRepo))
  for (const r of [mockRepo, pgRepo]) expect(await r.updateUser('u-duc-huy', { bannedAt: null })).toMatchObject({ bannedAt: null })
})
it('đánh giá theo trang và đánh giá của một người giống nhau', async () => {
  for (const p of [{ page: 1, pageSize: 3, viewerId: null }, { page: 2, pageSize: 3, viewerId: 'u1' }]) {
    expect(await pgRepo.listReviewPage('kiem-tam-id', p)).toEqual(await mockRepo.listReviewPage('kiem-tam-id', p))
  }
  const [first] = (await mockRepo.listReviewPage('kiem-tam-id', { page: 1, pageSize: 1, viewerId: null })).rows
  expect(await pgRepo.findReview('kiem-tam-id', first.user.id)).toEqual(first)
  expect(await pgRepo.findReviewById(first.id)).toEqual(first)
  expect(await pgRepo.findReview('kiem-tam-id', 'u1')).toBeNull()
})
it('chặn người dùng: danh sách, số đếm, đánh giá, bình luận gần đây và thông báo trả lời giống nhau', async () => {
  const at = (s: number) => new Date(Date.UTC(2030, 0, 1, 0, 0, s)).toISOString()
  const run = async (r: typeof pgRepo) => {
    // c1's writer is u1, with a reply by Thu Hà: blocking her hides a reply, blocking u1 a whole thread.
    await r.setBlocked('u-mai-chi', 'u-thu-ha', true, at(1))
    await r.setBlocked('u-mai-chi', 'u1', true, at(2))
    await r.setBlocked('u-mai-chi', 'u-thu-ha', true, at(3))
    await r.setBlocked('u1', 'u-thu-ha', true, at(4))
    const notified = (await r.listNotificationPage('u1', { page: 1, pageSize: 1 })).total
    for (const id of ['u-thu-ha', 'u-lam-nhi']) await r.insertComment({ storyId: 'kiem-tam-id', parentId: 'c1', user: { id, name: id, avatarUrl: null }, body: id, chapterN: 312, createdAt: at(5) })
    const views = []
    for (const viewerId of ['u-mai-chi', 'u1', 'u-thu-ha', null]) {
      const page = await r.listCommentPage('kiem-tam-id', { sort: 'new', viewerId, page: 1, pageSize: 3 })
      views.push([
        page.roots.map((c) => c.body), page.replies.map((c) => c.body), page.total,
        await r.countComments('kiem-tam-id', { viewerId }), await r.countComments('kiem-tam-id', { chapterN: 312, viewerId }),
        await r.listReviewPage('kiem-tam-id', { page: 1, pageSize: 2, viewerId }), await r.listRecentComments(10, false, viewerId),
        viewerId && await r.listBlocked(viewerId),
      ])
    }
    const added = (await r.listNotificationPage('u1', { page: 1, pageSize: 1 })).total - notified
    await r.setBlocked('u-mai-chi', 'u1', false, at(6))
    return [views, added, await r.listBlocked('u-mai-chi'), await r.isBlocked('u1', 'u-mai-chi'), await r.isBlocked('u-thu-ha', 'u-mai-chi')]
  }
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg.slice(1)).toEqual([1, [{ id: 'u-thu-ha', name: 'Thu Hà', avatarUrl: null, blockedAt: at(1) }], false, true])
})
it('truyện chờ duyệt: chỉ chủ, mod và admin tìm thấy theo slug, không danh sách công khai nào có nó', async () => {
  const slugs = await Promise.all([mockRepo, pgRepo].map(async (r) => {
    const id = await r.insertStory({
      slug: 'zyx-cho-duyet', title: 'Zyx Chờ Duyệt', type: 'text', status: 'ongoing', translated: false, description: '', summary: '', genres: ['kinh-di'],
      coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now: '2026-12-13T00:00:00Z', moderation: 'pending',
    })
    await r.publishChapter((await r.insertChapter({ storyId: id, n: 1, title: 'Một', paragraphs: ['a'], now: '2026-12-13T00:00:00Z' })).id, '2026-12-13T00:00:00Z')
    return id
  }))
  expect(slugs).toHaveLength(2)
  const seen = async (r: typeof pgRepo) => [
    ...(await Promise.all([undefined, null, { id: 'u-khac', role: 'author' as const }, { id: 'u1', role: 'reader' as const }, { id: 'u-khac', role: 'admin' as const }, { id: 'u-khac', role: 'mod' as const }]
      .map(async (v) => (await r.findStoryBySlug('zyx-cho-duyet', v))?.moderation ?? null))),
    (await r.queryStories({ q: 'zyx' }, 'updated', { page: 1, pageSize: 50 })).total,
    (await r.searchAuthors('minh an', 10)).length,
    (await r.relatedStories('gen-7-id', 50)).some((s) => s.slug === 'zyx-cho-duyet'),
  ]
  expect(await seen(pgRepo)).toEqual(['pending', null, null, 'pending', 'pending', 'pending', 0, 0, false])
  expect(await seen(mockRepo)).toEqual(await seen(pgRepo))
})
it('hàng đợi duyệt truyện và quyết định duyệt giống nhau', async () => {
  const at = ['2026-12-13T02:00:00Z', '2026-12-13T01:00:00Z']
  for (const r of [mockRepo, pgRepo]) {
    for (const [i, now] of at.entries()) {
      await r.insertStory({
        slug: `zyx-${i}`, title: `Zyx ${i}`, type: 'text', status: 'ongoing', translated: false, description: '', summary: '', genres: ['kinh-di'],
        coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now, moderation: 'pending',
      })
    }
  }
  const queue = async (r: typeof pgRepo, moderation: 'pending' | 'rejected') => (await r.queryModeration({ moderation, page: 1, pageSize: 10 })).rows.map((s) => [s.slug, s.moderationNote])
  const decide = async (r: typeof pgRepo) => {
    const id = (await r.findStoryBySlug('zyx-1'))!.id
    const first = await r.decideStory(id, { moderation: 'rejected', note: 'Trùng', notice: { userId: 'u1', text: 'Truyện Zyx 1 bị từ chối: Trùng', href: '/tac-gia', now: '2026-12-13T03:00:00Z' } })
    const again = await r.decideStory(id, { moderation: 'approved', note: null, notice: null })
    const [n] = (await r.listNotificationPage('u1', { page: 1, pageSize: 1 })).rows
    return [first, again, await queue(r, 'pending'), await queue(r, 'rejected'), [n.kind, n.text, n.href, n.read, n.createdAt]]
  }
  expect(await queue(pgRepo, 'pending')).toEqual([['zyx-1', null], ['zyx-0', null]])
  expect(await queue(mockRepo, 'pending')).toEqual(await queue(pgRepo, 'pending'))
  expect(await decide(mockRepo)).toEqual(await decide(pgRepo))
})
it('đơn đăng ký tác giả: hàng đợi và quyết định giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    const a = await r.insertApplication({ userId: 'u-kiem-khach', penName: 'Bút', intro: 'Giới thiệu dài', sampleUrl: null, now: '2026-12-13T01:00:00Z' })
    const queue = (await r.queryApplications({ status: 'pending', page: 1, pageSize: 10 })).rows.map(({ id, ...x }) => ({ ...x, own: id === a.id }))
    const notice = { userId: 'u-kiem-khach', text: 'Duyệt', href: '/tac-gia', now: '2026-12-13T02:00:00Z' }
    const decided = [await r.decideApplication(a.id, { status: 'approved', authorName: 'Bút', note: null, by: 'u-thu-ha', now: notice.now, notice }),
      await r.decideApplication(a.id, { status: 'rejected', note: 'x', by: 'u-thu-ha', now: notice.now, notice })]
    const latest = (await r.findLatestApplication('u-kiem-khach'))!
    // A second pending insert is covered on real connections (committed/applications.test.ts): here it would abort the test transaction.
    return [queue, decided, { ...latest, id: latest.id === a.id }, (await r.findUser('u-kiem-khach'))!.role, (await r.findUser('u-kiem-khach'))!.authorName,
      // Mock seed notices are shared by every user, so compare the newest row rather than counts.
      (await r.listNotificationPage('u-kiem-khach', { page: 1, pageSize: 1 })).rows.map(({ kind, text, href, read, createdAt }) => [kind, text, href, read, createdAt])]
  }
  expect(await run(mockRepo)).toEqual(await run(pgRepo))
})
it('báo cáo lặp của cùng người không tính hai lần; trả lời bình luận tạo thông báo reply giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    for (let i = 0; i < 2; i++) await r.insertReport({ commentId: 'c2', userId: 'u-kiem-khach', reason: 'Spam', createdAt: '2026-12-13T01:00:00.000Z' })
    const reported = (await r.queryReports({ page: 1, pageSize: 50 })).rows.find((x) => x.id === 'c2')
    const root = (await r.findComment('c2'))!
    const replier = root.user.id === 'u-kiem-khach' ? { id: 'u1', name: 'Minh An' } : { id: 'u-kiem-khach', name: 'Kiếm Khách' }
    await r.insertComment({ storyId: root.storyId, parentId: root.id, user: { ...replier, avatarUrl: null }, body: 'Trả lời', chapterN: root.chapterN, createdAt: '2030-01-01T00:00:00.000Z' })
    // A reply to one's own comment notifies no one.
    await r.insertComment({ storyId: root.storyId, parentId: root.id, user: { ...root.user, avatarUrl: null }, body: 'Tự trả lời', chapterN: root.chapterN, createdAt: '2030-01-02T00:00:00.000Z' })
    const notices = (await r.listNotificationPage(root.user.id, { page: 1, pageSize: 1 })).rows.map(({ kind, text, href, read, createdAt }) => [kind, text, href, read, createdAt])
    return [reported?.reportCount, notices]
  }
  const pg = await run(pgRepo)
  expect(await run(mockRepo)).toEqual(pg)
  expect((pg[1] as unknown[][])[0][0]).toBe('reply')
})
it('báo cáo gộp theo nội dung, ẩn kèm khóa và bỏ qua giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    await r.insertReport({ commentId: 'c1', userId: 'u-kiem-khach', reason: 'Spam', createdAt: '2026-12-13T01:00:00.000Z' })
    const first = [await r.queryReports({ page: 1, pageSize: 50 }), await r.queryReports({ page: 2, pageSize: 2 })]
    const story = async () => { const s = (await r.findStoryById('kiem-tam-id'))!; return [s.commentCount, s.rating, s.ratingCount] }
    const before = await story()
    const review = first[0].rows.find((x) => x.kind === 'review')!
    const done = [
      await r.hideReported('comment', 'c1', '2026-12-20T01:00:00.000Z'), await r.hideReported('comment', 'c1', null),
      await r.dismissReports('review', review.id), await r.dismissReports('review', review.id),
    ]
    return [first, before, await story(), done, await r.queryReports({ page: 1, pageSize: 50 }), await r.findMutedUntil('u1'), await r.findMutedUntil('u-kiem-khach')]
  }
  const pg = await run(pgRepo)
  expect(await run(mockRepo)).toEqual(pg)
  // c1 has one reply, so hiding it takes two comments off the count.
  expect(pg[2]).toEqual([(pg[1] as number[])[0] - 2, (pg[1] as number[])[1], (pg[1] as number[])[2]])
  expect(pg[3]).toEqual([true, false, true, false])
})
it('khiếu nại bản quyền: hàng đợi và gỡ truyện giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    const claim = { storyId: 'kiem-tam-id', userId: 'u-kiem-khach', name: 'Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc.', evidenceUrl: null }
    const a = await r.insertClaim({ ...claim, now: '2026-12-13T01:00:00Z' })
    const b = await r.insertClaim({ ...claim, now: '2026-12-13T02:00:00Z' })
    const strip = (rows: Awaited<ReturnType<typeof r.queryClaims>>['rows']) => rows.map(({ id, ...x }) => ({ ...x, own: [a.id, b.id].indexOf(id) }))
    const open = strip((await r.queryClaims({ status: 'open', page: 1, pageSize: 10 })).rows)
    const notice = { userId: 'u1', text: 'Gỡ', href: '/tac-gia', now: '2026-12-13T03:00:00Z' }
    const decided = [await r.decideClaim(a.id, { status: 'removed', by: 'u-thu-ha', now: notice.now, note: 'Gỡ do khiếu nại bản quyền', notice }),
      await r.decideClaim(b.id, { status: 'dismissed', by: 'u-thu-ha', now: notice.now, note: null, notice: null })]
    const s = (await r.findStoryById('kiem-tam-id'))!
    const [n] = (await r.listNotificationPage('u1', { page: 1, pageSize: 1 })).rows
    return [open, decided, strip((await r.queryClaims({ status: 'removed', page: 1, pageSize: 10 })).rows), [s.moderation, s.moderationNote], [n.text, n.createdAt],
      (await r.findClaim(b.id))!.status]
  }
  expect(await run(mockRepo)).toEqual(await run(pgRepo))
})
it('tiến độ: đọc, nghe ghi riêng cột của mình, không lùi trừ khi force, giống nhau', async () => {
  const at = (m: number) => `2026-12-13T10:0${m}:00.000Z`
  const run = async (r: typeof pgRepo) => {
    // u1 has seeded progress on this story, so the first two steps force a known start.
    await r.advanceProgress('u1', 'kiem-tam-id', { mode: 'read', n: 5, positionSec: 0, offset: 0.5, page: null, force: true, at: at(0) })
    await r.advanceProgress('u1', 'kiem-tam-id', { mode: 'listen', n: 3, positionSec: 40, offset: null, page: null, force: true, at: at(1) })
    await r.advanceProgress('u1', 'kiem-tam-id', { mode: 'read', n: 4, positionSec: 0, offset: null, page: null, force: false, at: at(2) }) // backwards: ignored
    const a = await r.getProgress('u1', 'kiem-tam-id')
    await r.advanceProgress('u1', 'kiem-tam-id', { mode: 'listen', n: 1, positionSec: 9, offset: null, page: null, force: true, at: at(3) })
    return [a, await r.getProgress('u1', 'kiem-tam-id')]
  }
  const got = await run(pgRepo)
  expect(got).toEqual(await run(mockRepo))
  expect(got[0]).toEqual({ read: 5, readOffset: 0.5, readPage: null, listen: 3, listenPositionSec: 40, lastReadAt: at(1) })
})
it('thể loại: thêm, đổi tên, đổi thứ tự, xóa giống nhau, kể cả thể loại trong dòng truyện', async () => {
  const run = async (r: typeof pgRepo) => {
    await r.insertGenre({ slug: 'xuyen-khong', name: 'Xuyên Không' })
    const renamed = await r.renameGenre('tien-hiep', 'Tiên Hiệp Mới')
    const slugs = (await r.listGenres()).map((g) => g.slug)
    const bad = await r.reorderGenres(slugs.slice(1))
    const ok = await r.reorderGenres([...slugs].reverse())
    const counts = [await r.deleteGenre('tien-hiep'), await r.deleteGenre('xuyen-khong'), await r.deleteGenre('khong-co')]
    const story = await r.findStoryBySlug('kiem-tam-van-dao')
    return [renamed, bad, ok, counts, await r.listGenres(), story!.genres, await r.renameGenre('khong-co', 'x')]
  }
  expect(await run(pgRepo)).toEqual(await run(mockRepo))
})
it('bảng truyện quản trị và khôi phục truyện bị gỡ giống nhau', async () => {
  const NOTE = 'Gỡ do khiếu nại bản quyền'
  const ids = async (r: typeof pgRepo, o: Parameters<typeof pgRepo.queryAdminStories>[0]) => { const x = await r.queryAdminStories(o); return [x.rows.map((s) => s.id), x.total] }
  for (const r of [mockRepo, pgRepo]) {
    await r.updateStory('kiem-tam-id', { moderation: 'rejected', moderationNote: NOTE })
    await r.updateStory('hai-tac-id', { moderation: 'rejected', moderationNote: 'Khác', editorPick: true })
  }
  for (const o of [{ page: 1, pageSize: 30 }, { page: 3, pageSize: 30 }, { nq: 'kiem', page: 1, pageSize: 30 }, { moderation: 'rejected' as const, page: 1, pageSize: 30 },
    { moderation: 'rejected' as const, notes: [NOTE, 'x'], page: 1, pageSize: 30 }, { adult: true, page: 1, pageSize: 30 }, { adult: false, nq: 'a', page: 2, pageSize: 7 }]) {
    expect(await ids(pgRepo, o)).toEqual(await ids(mockRepo, o))
  }
  const notice = { userId: 'u1', text: 'Khôi phục thử', href: '/truyen/kiem-tam-van-dao', now: '2026-12-19T00:00:00.000Z' }
  const run = async (r: typeof pgRepo) => [
    await r.restoreStory('hai-tac-id', { note: NOTE, notice }), await r.restoreStory('kiem-tam-id', { note: NOTE, notice }), await r.restoreStory('kiem-tam-id', { note: NOTE, notice }),
    (await r.findStoryById('kiem-tam-id'))!.moderationNote, (await r.findStoryById('hai-tac-id'))!.editorPick,
    (await r.listNotificationPage('u1', { page: 1, pageSize: 1 })).rows.map((n) => n.text),
  ]
  expect(await run(pgRepo)).toEqual(await run(mockRepo))
})
it('số liệu theo ngày giống nhau trong cửa sổ 30 ngày', async () => {
  const since = vnDay(new Date(), 29)
  const byDay = async (r: typeof pgRepo) => (await r.dailyStats(since)).sort((a, b) => a.day.localeCompare(b.day))
  expect(await byDay(pgRepo)).toEqual(await byDay(mockRepo))
})
it('số liệu theo ngày của từng truyện giống nhau', async () => {
  // A fixed day: the mock clock stands at 2026-12-10, so a window counted from today would empty out.
  const run = async (r: typeof pgRepo) => (await r.storyDailyStats(['kiem-tam-id', 'hai-tac-id'], '2026-11-20'))
    .sort((a, b) => a.day.localeCompare(b.day) || a.storyId.localeCompare(b.storyId))
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg.reduce((n, d) => n + d.follows, 0)).toBe(2)
  expect(await pgRepo.storyDailyStats([], '2026-11-20')).toEqual([])
})
it('chỗ người đọc dừng giống nhau', async () => {
  // The seed has u1 at chapter 312 (reading) and 305 (listening), last seen on 2026-12-10.
  const before = '2026-12-15T00:00:00.000Z'
  expect(await pgRepo.readerPlaces('kiem-tam-id', before)).toEqual([{ n: 312, readers: 1, stopped: 1 }])
  expect(await mockRepo.readerPlaces('kiem-tam-id', before)).toEqual([{ n: 312, readers: 1, stopped: 1 }])
  expect(await pgRepo.readerPlaces('kiem-tam-id', '2026-12-01T00:00:00.000Z')).toEqual(await mockRepo.readerPlaces('kiem-tam-id', '2026-12-01T00:00:00.000Z'))
})
it('xóa chương: số chương, audio và danh sách tác giả giống nhau', async () => {
  const pick = (s: { chapterCount: number; hasAudio: boolean } | null) => s && [s.chapterCount, s.hasAudio]
  for (const r of [mockRepo, pgRepo]) {
    const top = (await r.latestChapters('hai-tac-id', 1))[0]
    await r.deleteChapter(`hai-tac-id:${top.n}`)
    await r.deleteChapter('hai-tac-id:2')
    await r.deleteChapter('hai-tac-id:khong-co')
  }
  expect(pick(await pgRepo.findStoryById('hai-tac-id'))).toEqual(pick(await mockRepo.findStoryById('hai-tac-id')))
  const ns = async (r: typeof mockRepo) => (await r.listAuthorChapterPage('hai-tac-id', { page: 1, pageSize: 5 })).rows.map((c) => c.n)
  expect(await ns(pgRepo)).toEqual(await ns(mockRepo))
})
it('xoá chương cuối kéo tiến độ đọc và nghe về chương cuối còn lại, hết chương thì về null', async () => {
  const run = async (r: typeof pgRepo) => {
    const now = '2026-12-13T00:00:00Z'
    const id = await r.insertStory({
      slug: 'zyx-xoa-chuong', title: 'Zyx Xoá Chương', type: 'text', status: 'ongoing', translated: false, description: '', summary: '', genres: ['kinh-di'],
      coverKey: null, ownerId: 'u1', author: { id: 'a-minh-an', name: 'Minh An' }, now, moderation: 'approved',
    })
    const [c1, c2] = [await r.insertChapter({ storyId: id, n: 1, title: 'Một', paragraphs: ['a'], now }), await r.insertChapter({ storyId: id, n: 2, title: 'Hai', paragraphs: ['b'], now })]
    for (const c of [c1, c2]) await r.publishChapter(c.id, now)
    const lastReadAt = '2026-12-13T01:00:00.000Z'
    await r.setProgress('u1', id, { read: 2, readOffset: 0.5, readPage: 3, listen: 2, listenPositionSec: 40, lastReadAt })
    await r.setProgress('u-kiem-khach', id, { read: 1, readOffset: 0.3, readPage: null, listen: 1, listenPositionSec: 10, lastReadAt })
    await r.deleteChapter(c2.id)
    const afterLast = [await r.getProgress('u1', id), await r.getProgress('u-kiem-khach', id)]
    await r.deleteChapter(c1.id)
    return [afterLast, await r.getProgress('u1', id)]
  }
  const pg = await run(pgRepo)
  expect(pg).toEqual([
    [{ read: 1, readOffset: null, readPage: null, listen: 1, listenPositionSec: null, lastReadAt: '2026-12-13T01:00:00.000Z' },
      { read: 1, readOffset: 0.3, readPage: null, listen: 1, listenPositionSec: 10, lastReadAt: '2026-12-13T01:00:00.000Z' }],
    { read: null, readOffset: null, readPage: null, listen: null, listenPositionSec: null, lastReadAt: '2026-12-13T01:00:00.000Z' },
  ])
  expect(await run(mockRepo)).toEqual(pg)
})
it('tag: trang truyện, gợi ý, lọc và ghi giống nhau', async () => {
  for (const r of [mockRepo, pgRepo]) await r.setStoryTags('van-gioi-id', [{ slug: 'nhiet-huyet', name: 'nhiệt huyết' }, { slug: 'moi', name: 'mới' }])
  for (const id of ['kiem-tam-id', 'van-gioi-id', 'robot-meo-id']) expect(await pgRepo.storyTags(id)).toEqual(await mockRepo.storyTags(id))
  for (const q of ['h', 'hai', 'nhiet', 'x', 'moi']) expect(await pgRepo.searchTags(q, 10)).toEqual(await mockRepo.searchTags(q, 10))
  const slugs = (x: { rows: { slug: string }[]; total: number }) => [x.rows.map((s) => s.slug), x.total]
  for (const tag of ['nhiet-huyet', 'hai-huoc', 'moi']) {
    expect(slugs(await pgRepo.queryStories({ tag }, 'views', { page: 1, pageSize: 50 }))).toEqual(slugs(await mockRepo.queryStories({ tag }, 'views', { page: 1, pageSize: 50 })))
  }
})
it('báo lỗi chương: hàng đợi, danh sách của tác giả, thông báo một lần mỗi ngày và đóng giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    const at = (m: number) => `2026-12-13T0${m}:00:00.000Z`
    const notice = (now: string) => ({ userId: 'u1', text: 'Chương bị báo lỗi', href: '/tac-gia/truyen/kiem-tam-id?baoloi=kiem-tam-id:2', now, since: '2026-12-12T17:00:00.000Z' })
    const added = [
      await r.insertChapterReport({ chapterId: 'kiem-tam-id:2', userId: 'u-kiem-khach', reason: 'typo', note: 'Sai tên', createdAt: at(1) }, notice(at(1))),
      await r.insertChapterReport({ chapterId: 'kiem-tam-id:2', userId: 'u-lam-nhi', reason: 'order', note: null, createdAt: at(2) }, notice(at(2))),
      await r.insertChapterReport({ chapterId: 'kiem-tam-id:2', userId: 'u-kiem-khach', reason: 'other', note: null, createdAt: at(3) }, notice(at(3))),
      await r.insertChapterReport({ chapterId: 'kiem-tam-id:5', userId: 'u-kiem-khach', reason: 'media', note: null, createdAt: at(1) }, null),
    ]
    const sent = (await r.listNotificationPage('u1', { page: 1, pageSize: 50 })).rows.filter((x) => x.href.includes('baoloi')).map((x) => [x.text, x.href, x.createdAt])
    const before = [await r.queryReports({ page: 1, pageSize: 50 }), await r.listChapterReports('kiem-tam-id'), (await r.adminCounts()).pending]
    const closed = [await r.dismissReports('chapter', 'kiem-tam-id:2'), await r.dismissReports('chapter', 'kiem-tam-id:2'), await r.hideReported('chapter', 'kiem-tam-id:5', null)]
    await r.deleteChapter('kiem-tam-id:5')
    return [added, sent, before, closed, await r.listChapterReports('kiem-tam-id'), (await r.adminCounts()).pending]
  }
  const pg = await run(pgRepo)
  expect(await run(mockRepo)).toEqual(pg)
  expect(pg[0]).toEqual([true, true, false, true])
  expect(pg[1]).toHaveLength(1)
  expect(pg[3]).toEqual([true, false, false])
})
it('báo cáo truyện và người dùng: hàng đợi, số việc chờ, gỡ truyện, khóa và bỏ qua giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    const at = (m: number) => `2026-12-13T0${m}:00:00.000Z`
    const story = (storyId: string, userId: string, m: number, note: string | null = null) => r.insertStoryReport({ storyId, userId, reason: m % 2 ? 'sexual' : 'spam', note, createdAt: at(m) })
    const person = (reportedId: string, userId: string, m: number, note: string | null = null) => r.insertUserReport({ reportedId, userId, reason: m % 2 ? 'harass' : 'other', note, createdAt: at(m) })
    const pending = (await r.adminCounts()).pending
    // Four people on one story: the queue shows the newest three reasons. The first one reports twice.
    for (const [i, u] of ['u-kiem-khach', 'u-lam-nhi', 'u-mai-chi', 'u-hoang-long'].entries()) await story('kiem-tam-id', u, i + 1, i ? null : 'Chương 3')
    await story('kiem-tam-id', 'u-kiem-khach', 8, 'lần hai')
    await story('mua-ha-id', 'u-kiem-khach', 1)
    await story('hai-tac-id', 'u-kiem-khach', 1)
    await person('u-hoang-long', 'u-kiem-khach', 1, 'Chửi: nhiều lần')
    await person('u-hoang-long', 'u-lam-nhi', 1)
    await person('u-kiem-khach', 'u-hoang-long', 2)
    const p = { page: 1, pageSize: 50 }
    const before = [await r.queryReports(p), await r.queryReports({ ...p, kinds: ['story'] }), await r.queryReports({ page: 2, pageSize: 1, kinds: ['user'] }), await r.queryReports({ ...p, kinds: ['comment', 'review'] })]
    const added = (await r.adminCounts()).pending - pending
    const notice = { userId: 'u1', text: 'Truyện bị gỡ', href: '/tac-gia', now: at(9) }
    await r.updateStory('hai-tac-id', { moderation: 'rejected', moderationNote: 'Khác' })
    const done = [
      await r.hideReported('story', 'kiem-tam-id', at(9)), await r.takeDownReported('kiem-tam-id', { note: 'Gỡ', notice }), await r.takeDownReported('kiem-tam-id', { note: 'Gỡ', notice }),
      await r.takeDownReported('hai-tac-id', { note: 'Gỡ', notice }), await r.dismissReports('story', 'mua-ha-id'), await r.dismissReports('story', 'mua-ha-id'),
      await r.hideReported('user', 'u-hoang-long', at(9)), await r.hideReported('user', 'u-hoang-long', at(9)), await r.dismissReports('user', 'u-kiem-khach'), await r.dismissReports('user', 'u-kiem-khach'),
    ]
    const state = async (id: string) => { const s = (await r.findStoryById(id))!; return [s.moderation, s.moderationNote] }
    return {
      before, added, done, stories: [await state('kiem-tam-id'), await state('hai-tac-id'), await state('mua-ha-id')], mutes: [await r.findMutedUntil('u-hoang-long'), await r.findMutedUntil('u-kiem-khach')],
      notices: (await r.listNotificationPage('u1', p)).rows.filter((n) => n.text === 'Truyện bị gỡ').length, after: await r.queryReports({ ...p, kinds: ['story', 'user'] }),
    }
  }
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg.added).toBe(5)
  expect(pg.done).toEqual([false, true, false, true, true, false, true, false, true, false])
  expect(pg.notices).toBe(1)
  expect(pg.after).toEqual({ rows: [], total: 0 })
  expect(pg.before[1].rows[0]).toMatchObject({ id: 'kiem-tam-id', reportCount: 4, reasons: ['spam', 'sexual', 'spam'] })
})
it('chống spam: bình luận và nhận xét gần đây của một người giống nhau', async () => {
  const run = async (r: typeof pgRepo) => {
    const now = Date.now()
    const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString()
    for (const [body, minAgo] of [['mới', 1], ['cũ', 30]] as const) {
      await r.insertComment({ storyId: 'kiem-tam-id', parentId: null, user: { id: 'u1', name: 'x', avatarUrl: null }, body, chapterN: null, createdAt: at(minAgo) })
    }
    await r.saveReview({ storyId: 'kiem-tam-id', user: { id: 'u1', name: 'x', avatarUrl: null }, stars: 4, body: 'nhận xét', now: at(2) })
    await r.saveReview({ storyId: 'hai-tac-id', user: { id: 'u1', name: 'x', avatarUrl: null }, stars: 4, body: '', now: at(2) })
    const key = (t: { kind: string; storyId: string; body: string }) => `${t.kind}|${t.storyId}|${t.body}`
    return (await r.recentUserTexts('u1', at(10))).map(key).toSorted()
  }
  const got = await run(pgRepo)
  expect(got).toEqual(await run(mockRepo))
  expect(got).toEqual(['comment|kiem-tam-id|mới', 'review|kiem-tam-id|nhận xét'])
})
it('xóa tài khoản: truyện, số đếm, bình luận, đánh giá, đơn, khiếu nại và danh sách người dùng còn lại giống nhau', async () => {
  const now = '2026-12-20T00:00:00.000Z'
  const run = async (r: typeof pgRepo) => {
    const user = (id: string) => ({ id, name: id, avatarUrl: null })
    const say = async (by: string, parentId: string | null = null) => (await r.insertComment({ storyId: 'mua-ha-id', parentId, user: user(by), body: `${by} viết`, chapterN: 2, createdAt: now })).id
    const root = await say('u1')
    await say('u-khac', root)
    const other = await say('u-khac')
    await say('u1', other)
    for (const id of ['u1', 'u-mai-chi']) await r.setLike(other, id, true)
    await r.saveReview({ storyId: 'mua-ha-id', user: user('u1'), stars: 1, body: '', now })
    await r.insertReport({ commentId: other, userId: 'u1', reason: 'x', createdAt: now })
    for (const storyId of ['mua-ha-id', 'kiem-tam-id']) for (const userId of ['u1', 'u-khac']) await r.insertStoryReport({ storyId, userId, reason: 'spam', note: null, createdAt: now })
    for (const [reportedId, userId] of [['u1', 'u-khac'], ['u-khac', 'u1'], ['u-khac', 'u-mai-chi']]) await r.insertUserReport({ reportedId, userId, reason: 'spam', note: null, createdAt: now })
    await r.setBlocked('u-mai-chi', 'u1', true, now)
    await r.setFollowing('u-khac', 'mua-ha-id', true)
    const a = await r.insertApplication({ userId: 'u-khac', penName: 'x', intro: 'x', sampleUrl: null, now })
    await r.decideApplication(a.id, { status: 'rejected', note: null, by: 'u1', now, notice: { userId: 'u-khac', text: 'x', href: '/', now } })
    const claim = (userId: string, storyId: string) => r.insertClaim({ storyId, userId, name: 'x', email: 'x@example.com', description: 'x', evidenceUrl: null, now })
    const sent = await claim('u1', 'mua-ha-id')
    const decided = await claim('u-khac', 'mua-ha-id')
    const onMine = await claim('u-khac', 'kiem-tam-id')
    await r.decideClaim(decided.id, { status: 'dismissed', by: 'u1', now, note: null, notice: null })

    const results = [await r.deleteAccount('u1'), await r.deleteAccount('u1'), await r.deleteAccount('khong-co')]
    const stories = (await r.queryAdminStories({ page: 1, pageSize: 100 })).rows.map((s) => [s.id, s.ownerId, s.followers, s.commentCount, s.rating, s.ratingCount, s.chapterCount])
    const p = { page: 1, pageSize: 50 }
    const page = await r.listCommentPage('mua-ha-id', { sort: 'new', viewerId: 'u-mai-chi', ...p })
    const strip = (c: Awaited<ReturnType<typeof r.findClaim>>) => c && [c.userId, c.name, c.email, c.status, c.decidedAt, c.decidedBy]
    return {
      results, stories, comments: [...page.roots, ...page.replies].map((c) => [c.body, c.likes, c.user.name]), total: page.total, recent: (await r.listRecentComments(20)).map((c) => c.body),
      reviews: await r.listReviewPage('mua-ha-id', { ...p, viewerId: null }), users: await r.queryUsers(p), user: await r.findUser('u1'),
      blocked: await r.listBlocked('u-mai-chi'), following: await r.listFollowing('u1'), progress: await r.listProgress('u1'), notify: await r.getNotifySettings('u1'),
      application: [(await r.findApplication(a.id))?.status, (await r.findApplication(a.id))?.decidedBy], claims: [strip(await r.findClaim(sent.id)), strip(await r.findClaim(decided.id)), await r.findClaim(onMine.id)],
      reports: (await r.queryReports(p)).rows.map((x) => [x.body, x.reportCount]), counts: await r.adminCounts(),
    }
  }
  const pg = await run(pgRepo)
  expect(pg).toEqual(await run(mockRepo))
  expect(pg.results).toEqual([true, false, false])
  expect(pg.claims).toEqual([[null, 'x', 'x@example.com', 'open', null, null], ['u-khac', 'x', 'x@example.com', 'dismissed', now, null], null])
  expect(pg.stories.some((s) => s[0] === 'kiem-tam-id')).toBe(false)
})
