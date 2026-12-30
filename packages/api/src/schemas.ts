import { z } from 'zod'
import { toComicSettings, toTextSettings } from './reader-settings'
import type { AdminAuthorApplication, CopyrightClaim, AdminStory, AdminUser, AuthorApplication, AuthorChapter, AuthorRef, AuthProviders, BlockedUser, Chapter, ChapterAudio, ChapterAudioWithNav, ChapterInput, ChapterListItem, Comment, CommentPage, Genre, HomeFeed, LibraryItem, Me, Notification, NotificationPage, NotifySettings, NotifySettingsInput, Paginated, PresignResponse, ProfileInput, ReaderSettings, RecentComment, Review, StoryDetail, StoryInput, StoryReportInput, StorySummary, UserReportInput } from './types'

// Network JSON is validated here; these schemas are the only place response shapes are asserted.
const storyType = z.enum(['text', 'comic'])
const storyStatus = z.enum(['ongoing', 'completed'])
const role = z.enum(['reader', 'author', 'mod', 'admin'])
export const moderationSchema = z.enum(['pending', 'approved', 'rejected'])
export const reportKindSchema = z.enum(['comment', 'review', 'chapter', 'story', 'user'])
export const chapterReportReasonSchema = z.enum(['typo', 'missing', 'order', 'media', 'other'])
export const claimStatusSchema = z.enum(['open', 'removed', 'dismissed'])
export const copyrightClaimSchema: z.ZodType<CopyrightClaim> = z.object({ id: z.string(), status: claimStatusSchema, createdAt: z.string() })

export const paginated = <T>(item: z.ZodType<T>): z.ZodType<Paginated<T>> =>
  z.object({ items: z.array(item), page: z.number(), pageSize: z.number(), total: z.number(), hasMore: z.boolean() })

// For an app older than the server: items this build cannot read are dropped and the rest still shows (spec 2026-12-22 6.6).
// The warning names fields only, because the items can hold private text.
export const lenientArray = <T>(item: z.ZodType<T>): z.ZodType<T[], unknown> =>
  z.array(z.unknown()).transform((raw) => {
    const results = raw.map((v) => item.safeParse(v))
    const bad = results.flatMap((r) => (r.success ? [] : [r.error]))
    if (bad.length) console.warn(`lenientArray: bỏ ${bad.length} mục sai schema`, [...new Set(bad.flatMap((e) => e.issues.map((i) => i.path.join('.') || '(cả mục)')))])
    return results.flatMap((r) => (r.success ? [r.data] : []))
  })
// `paginated` for the mobile app: every list it loads by the page reads its items this way. The next page follows from `page` and
// `hasMore`, never from the number of items, since dropped ones make a page shorter.
export const lenientPage = <T>(item: z.ZodType<T>) =>
  z.object({ items: lenientArray(item), page: z.number(), pageSize: z.number(), total: z.number(), hasMore: z.boolean() })

export const genreSchema: z.ZodType<Genre> = z.object({ slug: z.string(), name: z.string() })
export const authorRefSchema: z.ZodType<AuthorRef> = z.object({ id: z.string(), name: z.string() })

const storySummaryShape = {
  id: z.string(), slug: z.string(), title: z.string(), type: storyType, status: storyStatus, coverUrl: z.string(),
  author: authorRefSchema, genres: z.array(genreSchema),
  chapterCount: z.number(), views: z.number(), rating: z.number(), ratingCount: z.number(), followers: z.number(),
  hasAudio: z.boolean(), translated: z.boolean(), editorPick: z.boolean(), summary: z.string(), createdAt: z.string(), updatedAt: z.string(),
  periodViews: z.number().optional(),
  // Added 2026-12-13 (spec pwa-18): a response from a server without the field reads as not 18+.
  adult: z.boolean().default(false),
}
export const reviewSchema: z.ZodType<Review> = z.object({
  id: z.string(), user: z.object({ id: z.string(), name: z.string(), avatarUrl: z.string().nullable() }),
  stars: z.number(), body: z.string(), createdAt: z.string(), updatedAt: z.string(),
})

export const storySummarySchema: z.ZodType<StorySummary> = z.object(storySummaryShape)

export const recentCommentSchema: z.ZodType<RecentComment> = z.object({
  id: z.string(), userName: z.string(), body: z.string(), createdAt: z.string(),
  story: z.object({ slug: z.string(), title: z.string(), coverUrl: z.string() }), chapterN: z.number().nullable(),
})
// Read over the network by the mobile app only (the web renders both on the server), so the lists here and in
// notificationPageSchema are lenient.
const stories = lenientArray(storySummarySchema)
export const homeFeedSchema: z.ZodType<HomeFeed, unknown> = z.object({
  hero: lenientArray(z.object({ ...storySummaryShape, bannerUrl: z.string().nullable() })), editorPicks: stories, updated: stories,
  recentComments: lenientArray(recentCommentSchema), newNovels: stories, newComics: stories, newAudio: stories,
  // Added 2026-12-24: the server sent it before the contract named it.
  continueReading: lenientArray(z.object({ story: storySummarySchema, readChapter: z.number() })).default([]),
})
export const libraryItemSchema: z.ZodType<LibraryItem> = z.object({
  story: storySummarySchema, readChapter: z.number().nullable(), lastReadAt: z.string().nullable(), newChapters: z.number(),
})

// bannerUrl added later: a server without the field has no banners.
export const adminStorySchema: z.ZodType<AdminStory> = z.object({ ...storySummaryShape, moderation: moderationSchema, moderationNote: z.string().nullable(), bannerUrl: z.string().nullable().default(null) })

const authorApplicationShape = {
  id: z.string(), penName: z.string(), intro: z.string(), sampleUrl: z.string().nullable(), status: moderationSchema, note: z.string().nullable(),
  createdAt: z.string(), decidedAt: z.string().nullable(),
}
export const authorApplicationSchema: z.ZodType<AuthorApplication> = z.object(authorApplicationShape)
export const adminAuthorApplicationSchema: z.ZodType<AdminAuthorApplication> = z.object({
  ...authorApplicationShape, user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
})

export const chapterListItemSchema: z.ZodType<ChapterListItem> = z.object({
  n: z.number(), title: z.string(), publishedAt: z.string(), locked: z.boolean(), priceCoins: z.number().nullable(),
  hasAudio: z.boolean(), audioDurationSec: z.number().nullable(),
})

export const storyDetailSchema: z.ZodType<StoryDetail> = z.object({
  ...storySummaryShape,
  description: z.string(), bannerUrl: z.string().nullable(), commentCount: z.number(), latestChapters: z.array(chapterListItemSchema),
  firstAudioN: z.number().nullable(),
  // Added 2026-12-19: a server without the field has no tags.
  tags: z.array(z.object({ slug: z.string(), name: z.string() })).default([]),
  viewer: z.object({
    following: z.boolean(), readChapter: z.number().nullable(), listenChapter: z.number().nullable(), listenPositionSec: z.number().nullable(),
    readOffset: z.number().nullable(), readPage: z.number().nullable(),
    review: reviewSchema.nullable(), canReview: z.boolean(), isOwner: z.boolean(),
  }).nullable(),
})

const chapterBase = {
  story: z.object({ slug: z.string(), title: z.string(), type: storyType, chapterCount: z.number() }),
  n: z.number(), title: z.string(), prevN: z.number().nullable(), nextN: z.number().nullable(), commentCount: z.number(),
}
export const chapterSchema: z.ZodType<Chapter> = z.discriminatedUnion('kind', [
  z.object({ ...chapterBase, kind: z.literal('text'), paragraphs: z.array(z.string()) }),
  z.object({ ...chapterBase, kind: z.literal('comic'), pages: z.array(z.object({ url: z.string(), width: z.number(), height: z.number() })) }),
])

export const chapterAudioSchema: z.ZodType<ChapterAudio> = z.object({ n: z.number(), url: z.string(), durationSec: z.number(), sizeBytes: z.number(), narrator: z.string() })
// Added 2026-12-20: a server without the fields gives an untitled chapter with no neighbours.
export const chapterAudioWithNavSchema: z.ZodType<ChapterAudioWithNav, unknown> = z.object({
  n: z.number(), url: z.string(), durationSec: z.number(), sizeBytes: z.number(), narrator: z.string(),
  title: z.string().default(''), prevN: z.number().nullable().default(null), nextN: z.number().nullable().default(null),
})

export const commentSchema: z.ZodType<Comment> = z.lazy(() => z.object({
  id: z.string(), user: z.object({ id: z.string(), name: z.string(), avatarUrl: z.string().nullable() }),
  body: z.string(), chapterN: z.number().nullable(), likes: z.number(), likedByViewer: z.boolean(), createdAt: z.string(), replies: z.array(commentSchema),
}))
export const commentPageSchema: z.ZodType<CommentPage, unknown> = lenientPage(commentSchema).extend({ commentCount: z.number().optional() })

// Request body and response alike. A bad value inside text/comic falls back to its default, as the reader's local copy does;
// a missing or bad updatedAt is a 400, since last-write-wins cannot order it.
export const readerSettingsSchema: z.ZodType<ReaderSettings, unknown> = z.object({
  text: z.unknown().transform(toTextSettings).optional(),
  comic: z.unknown().transform(toComicSettings).optional(),
  updatedAt: z.iso.datetime({ offset: true }),
  textUpdatedAt: z.iso.datetime({ offset: true }).optional(),
  comicUpdatedAt: z.iso.datetime({ offset: true }).optional(),
})
export const meSchema: z.ZodType<Me> = z.object({
  id: z.string(), name: z.string(), email: z.string(), avatarUrl: z.string().nullable(), role, showAdult: z.boolean().default(false),
  // Added later: a server without the field reads as nothing synced.
  readerSettings: readerSettingsSchema.nullable().default(null),
})
export const blockedUserSchema: z.ZodType<BlockedUser> = z.object({ id: z.string(), name: z.string(), avatarUrl: z.string().nullable(), blockedAt: z.string() })
export const tagListSchema = z.array(z.object({ slug: z.string(), name: z.string() }))
export const meSettingsSchema = z.object({ showAdult: z.boolean() })
const noticeKind = z.enum(['new_chapter', 'reply', 'system'])
export const notificationSchema: z.ZodType<Notification> = z.object({
  id: z.string(), kind: noticeKind, text: z.string(), href: z.string(), read: z.boolean(), createdAt: z.string(),
})
export const notificationPageSchema: z.ZodType<NotificationPage, unknown> = lenientPage(notificationSchema).extend({ unreadCount: z.number() })
const noticeKinds = z.array(noticeKind)
export const notifySettingsSchema: z.ZodType<NotifySettings, unknown> = z.object({
  kinds: noticeKinds, emailDigest: z.boolean(), emailVerified: z.boolean(),
  // Added 2026-12-26: a server without the field cannot say that it sends mail, so the email row stays hidden.
  emailAvailable: z.boolean().default(false),
  appPushAvailable: z.boolean().default(false), // the same for the switch in the app
})
export const notifySettingsInputSchema: z.ZodType<NotifySettingsInput> = z.object({ kinds: noticeKinds.optional(), emailDigest: z.boolean().optional() })

// The server posts to this address later, so only real push services pass; anything else would let a user aim our server at a
// host of their choice.
const PUSH_HOSTS = ['fcm.googleapis.com']
const PUSH_HOST_SUFFIXES = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com']
export function isPushEndpoint(url: string): boolean {
  if (url.length > 1000 || !URL.canParse(url)) return false
  const u = new URL(url)
  return u.protocol === 'https:' && u.port === '' && u.username === '' && u.password === ''
    && (PUSH_HOSTS.includes(u.hostname) || PUSH_HOST_SUFFIXES.some((s) => u.hostname.endsWith(s)))
}
const pushEndpoint = z.string().refine(isPushEndpoint, 'Địa chỉ nhận thông báo không hợp lệ')
export const pushEndpointSchema = z.object({ endpoint: pushEndpoint })
// base64url of a 65-byte P-256 point and a 16-byte secret; browsers may or may not pad.
export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}=?$/), auth: z.string().regex(/^[\w-]{22}(==)?$/) }),
})
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>
// A phone of the app: the push token Expo gives it.
const pushToken = z.string().regex(/^Expo(nent)?PushToken\[[\w-]{10,64}\]$/, 'Mã nhận thông báo không hợp lệ')
export const pushTokenSchema = z.object({ token: pushToken })
export const pushDeviceSchema = z.object({ token: pushToken, platform: z.enum(['android', 'ios']) })
export type PushDeviceInput = z.infer<typeof pushDeviceSchema>
// What a push to the app carries besides its text: the notification's id and the page it leads to.
export const pushDataSchema = z.object({ id: z.string(), href: z.string() })
export const adminUserSchema: z.ZodType<AdminUser> = z.object({
  id: z.string(), name: z.string(), email: z.string(), role, imageQuotaBytes: z.number().nullable(), audioQuotaBytes: z.number().nullable(),
  // Added later: a server without the field has no mutes to show.
  mutedUntil: z.string().nullable().default(null),
  bannedAt: z.string().nullable().default(null), // likewise
})

export const authorChapterSchema: z.ZodType<AuthorChapter> = z.object({
  id: z.string(), n: z.number(), title: z.string(), status: z.enum(['draft', 'published', 'scheduled']), updatedAt: z.string(), publishedAt: z.string().nullable(),
  // Added later: a response from a server without the field reads as not scheduled.
  scheduledAt: z.string().nullable().default(null), audio: chapterAudioSchema.nullable(),
})
// The service checks the time itself, so a bad value gets the same Vietnamese message as the form.
export const scheduleInputSchema = z.object({ at: z.string() })

/** For answers without a body (204). */
export const noContentSchema = z.undefined()
export const followResultSchema = z.object({ following: z.boolean() })
export const likeResultSchema = z.object({ likes: z.number(), likedByViewer: z.boolean() })
export const presignResponseSchema: z.ZodType<PresignResponse> = z.object({ uploadUrl: z.string(), key: z.string(), expiresAt: z.string() })

// Request bodies (also used by route handlers).
// Upload keys come from presign (`cover/<uuid>.webp` ...); an already-resolved mock asset path is also accepted so seeded values round-trip through edit forms.
export const UPLOAD_KEY = { cover: /^cover\/[\w-]+\.webp$/, page: /^page\/[\w-]+\.webp$/, audio: /^audio\/[\w-]+\.mp3$/, banner: /^banner\/[\w-]+\.webp$/, avatar: /^avatar\/[\w-]+\.webp$/ }
export const MOCK_ASSET = /^\/mock\/(img|audio)\/[\w.-]+$/
export const uploadKeySchema = (kind: keyof typeof UPLOAD_KEY) => z.string().refine((k) => UPLOAD_KEY[kind].test(k) || MOCK_ASSET.test(k), 'Khóa tệp không hợp lệ')
// The length limit people see is the service's; this one only bounds the request.
const storyAuthorSchema = z.object({ kind: z.enum(['person', 'group']), name: z.string().max(200) })
export const storyInputSchema = z.object({
  title: z.string(), type: storyType, translated: z.boolean(), genres: z.array(z.string()).min(1).max(4), status: storyStatus,
  description: z.string(), coverKey: uploadKeySchema('cover').nullable(), adult: z.boolean().optional(),
  // The service checks count and length, with the form's messages.
  tags: z.array(z.string()).max(100).optional(),
  author: storyAuthorSchema.optional(),
}) satisfies z.ZodType<StoryInput>
// Each new page costs two storage calls at save time, so one chapter's page list is bounded.
export const MAX_CHAPTER_PAGES = 300
// chapters.n is a Postgres integer; a larger n would fail in the DB as a 500 instead of a field error.
export const MAX_CHAPTER_N = 2_147_483_647
export const chapterInputSchema = z.object({
  n: z.number().int().min(1).max(MAX_CHAPTER_N, `Số chương tối đa ${MAX_CHAPTER_N}`), title: z.string(), paragraphs: z.array(z.string()).optional(),
  pageKeys: z.array(uploadKeySchema('page')).max(MAX_CHAPTER_PAGES, `Tối đa ${MAX_CHAPTER_PAGES} trang mỗi chương`).optional(),
}) satisfies z.ZodType<ChapterInput>
export const profileInputSchema = z.object({
  name: z.string().optional(), avatarKey: uploadKeySchema('avatar').nullable().optional(), author: storyAuthorSchema.nullable().optional(),
}) satisfies z.ZodType<ProfileInput>

// Added 2026-12-23 (account deletion). stories: how many of the user's own stories go with the account.
export const deletePreviewSchema = z.object({ stories: z.number() })
// appleCode (added 2026-12-29): a fresh authorization code from Apple, for an account that has Apple; the server revokes with it.
export const deleteAccountInputSchema = z.object({ confirmEmail: z.string(), appleCode: z.string().max(1024).optional() })

// Added 2026-12-29 (GET /auth-providers).
export const authProvidersSchema = z.object({ google: z.boolean(), apple: z.boolean() }) satisfies z.ZodType<AuthProviders>

// Better Auth's GET /api/auth/list-accounts, what the app needs of it: how someone can sign in, and who they are there.
export const linkedAccountsSchema = z.array(z.object({ providerId: z.string(), accountId: z.string() }))

// Added 2026-12-19 (chapter error reports).
// Postgres refuses a NUL character, and nobody types one on purpose.
const reportNoteSchema = z.string().max(2000).transform((s) => s.replaceAll('\0', '')).nullable().optional()
export const chapterReportInputSchema = z.object({ reason: chapterReportReasonSchema, note: reportNoteSchema })
export const authorChapterReportSchema = z.object({
  chapterId: z.string(), n: z.number(), title: z.string(), reportCount: z.number(), lastReportedAt: z.string(),
  items: z.array(z.object({ reason: chapterReportReasonSchema, note: z.string().nullable(), createdAt: z.string() })),
})

// Added 2026-12-29 (reports of a story and of a person).
export const storyReportInputSchema = z.object({
  reason: z.enum(['sexual', 'rating', 'violence', 'illegal', 'spam', 'other']), note: reportNoteSchema,
}) satisfies z.ZodType<StoryReportInput>
export const userReportInputSchema = z.object({
  reason: z.enum(['harass', 'spam', 'profile', 'impersonate', 'other']), note: reportNoteSchema,
}) satisfies z.ZodType<UserReportInput>
