import { adminUserSchema, commentPageSchema, deleteAccountInputSchema, homeFeedSchema, lenientArray, lenientPage, libraryItemSchema, notificationPageSchema, notificationSchema, notifySettingsSchema, storySummarySchema } from '../src/schemas'

const notice = (id: string, kind = 'reply') => ({ id, kind, text: 'bí mật', href: '/thong-bao', read: false, createdAt: '2026-12-22T00:00:00.000Z' })
const story = (id: string) => ({
  id, slug: id, title: id, type: 'text', status: 'ongoing', coverUrl: '/c.webp', author: { id: 'a', name: 'A' }, genres: [{ slug: 'g', name: 'G' }],
  chapterCount: 1, views: 1, followers: 1, rating: 0, ratingCount: 0, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '',
  createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z',
})

let warn: ReturnType<typeof vi.spyOn>
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => vi.restoreAllMocks())

it('lenientArray bỏ mục sai, giữ mục đúng và thứ tự', () => {
  const list = lenientArray(notificationSchema)
  expect(list.parse([notice('1'), notice('2', 'gift'), notice('3'), { ...notice('4'), read: 'bí mật' }, null]).map((n) => n.id)).toEqual(['1', '3'])
  // One warning per call, with the count and the field paths but none of the content.
  expect(warn).toHaveBeenCalledTimes(1)
  const logged = JSON.stringify(warn.mock.calls[0])
  expect(logged).toContain('3')
  expect(logged).toContain('kind')
  expect(logged).toContain('read')
  expect(logged).not.toMatch(/gift|bí mật/)
})
it('lenientArray: đúng hết thì không cảnh báo, không phải mảng thì lỗi như thường', () => {
  const list = lenientArray(notificationSchema)
  expect(list.parse([notice('1')])).toEqual([notice('1')])
  expect(list.safeParse({ items: [] }).success).toBe(false)
  expect(list.safeParse(undefined).success).toBe(false)
  expect(warn).not.toHaveBeenCalled()
})
it('lenientPage bỏ mục sai, giữ số trang và tổng của máy chủ; thiếu trường của trang là lỗi', () => {
  const page = { items: [story('a'), { ...story('b'), type: 'video' }, story('c')], page: 2, pageSize: 3, total: 9, hasMore: true }
  expect(lenientPage(storySummarySchema).parse(page)).toEqual({ ...page, items: [story('a'), story('c')] })
  for (const field of ['items', 'page', 'pageSize', 'total', 'hasMore']) {
    expect([field, lenientPage(storySummarySchema).safeParse({ ...page, [field]: undefined }).success]).toEqual([field, false])
  }
})
it('trang thông báo: loại lạ bị bỏ, số chưa đọc giữ nguyên', () => {
  const page = { items: [notice('1', 'gift'), notice('2')], page: 1, pageSize: 20, total: 2, hasMore: false, unreadCount: 2 }
  expect(notificationPageSchema.parse(page)).toEqual({ ...page, items: [notice('2')] })
  expect(notificationPageSchema.safeParse({ ...page, unreadCount: undefined }).success).toBe(false)
})
it('cài đặt thông báo: máy chủ chưa có emailAvailable, appPushAvailable thì đọc thành không gửi được', () => {
  const old = { kinds: ['reply'], emailDigest: false, emailVerified: true }
  expect(notifySettingsSchema.parse(old)).toEqual({ ...old, emailAvailable: false, appPushAvailable: false })
  expect(notifySettingsSchema.parse({ ...old, emailAvailable: true, appPushAvailable: true })).toEqual({ ...old, emailAvailable: true, appPushAvailable: true })
})
it('trang bình luận: mục sai bị bỏ, số bình luận giữ nguyên; máy chủ chưa có trường này thì không có số', () => {
  const comment = { id: 'c1', user: { id: 'u', name: 'U', avatarUrl: null }, body: 'b', chapterN: null, likes: 0, likedByViewer: false, createdAt: '2026-12-22T00:00:00.000Z', replies: [] }
  const page = { items: [comment, { ...comment, id: 2 }], page: 1, pageSize: 20, total: 2, hasMore: false }
  expect(commentPageSchema.parse({ ...page, commentCount: 5 })).toEqual({ ...page, items: [comment], commentCount: 5 })
  expect(commentPageSchema.parse(page)).toEqual({ ...page, items: [comment] })
})
it('trang chủ: một truyện sai không làm mất khối; thiếu khối là lỗi', () => {
  const comment = { id: 'c', userName: 'U', body: 'b', createdAt: '2026-12-22T00:00:00.000Z', story: { slug: 's', title: 'S', coverUrl: '/c.webp' }, chapterN: null }
  const feed = {
    hero: [{ ...story('h'), bannerUrl: null }], editorPicks: [story('a'), { ...story('b'), type: 'video' }, story('c')], updated: [], recentComments: [comment],
    newNovels: [story('n')], newComics: [], newAudio: [], continueReading: [{ story: story('r'), readChapter: 3 }, { story: story('x'), readChapter: null }],
  }
  expect(homeFeedSchema.parse(feed)).toEqual({ ...feed, editorPicks: [story('a'), story('c')], continueReading: [{ story: story('r'), readChapter: 3 }] })
  expect(homeFeedSchema.safeParse({ ...feed, updated: undefined }).success).toBe(false)
})
it('trang chủ: phản hồi không có mục đang đọc thì đọc thành danh sách rỗng', () => {
  const feed = { hero: [], editorPicks: [], updated: [], recentComments: [], newNovels: [], newComics: [], newAudio: [] }
  expect(homeFeedSchema.parse(feed)).toEqual({ ...feed, continueReading: [] })
})
it('người dùng ở trang quản trị: máy chủ chưa có bannedAt thì đọc thành không khóa', () => {
  const old = { id: 'u', name: 'A', email: 'a@b.c', role: 'reader', imageQuotaBytes: null, audioQuotaBytes: null, mutedUntil: null }
  expect(adminUserSchema.parse(old).bannedAt).toBeNull()
  expect(adminUserSchema.parse({ ...old, bannedAt: '2026-12-29T00:00:00.000Z' }).bannedAt).toBe('2026-12-29T00:00:00.000Z')
})
it('mục tủ truyện', () => {
  const item = { story: story('s'), readChapter: null, lastReadAt: null, newChapters: 2 }
  expect(libraryItemSchema.parse(item)).toEqual(item)
  expect(libraryItemSchema.safeParse({ ...item, newChapters: '2' }).success).toBe(false)
})
it('xóa tài khoản: mã Apple không bắt buộc, dài quá thì bị từ chối', () => {
  const ok = (appleCode?: string) => deleteAccountInputSchema.safeParse({ confirmEmail: 'a@b.c', appleCode }).success
  expect([ok(), ok('c'.repeat(1024)), ok('c'.repeat(1025))]).toEqual([true, true, false])
})
