import { sql } from 'drizzle-orm'
import type { ReaderSettings } from '@truyenoi/api/types'
import {
  type AnyPgColumn, bigint, bigserial, boolean, check, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uniqueIndex,
} from 'drizzle-orm/pg-core'

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow()

// Better Auth tables (shape from its Drizzle schema generator, 1.7) plus our role and quota columns on user.
export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
  role: text({ enum: ['reader', 'author', 'mod', 'admin'] }).notNull().default('reader'),
  imageQuotaBytes: bigint({ mode: 'number' }),
  audioQuotaBytes: bigint({ mode: 'number' }),
  // Set when an admin hides reported content with a mute: no new comments or reviews until then.
  mutedUntil: timestamp({ withTimezone: true }),
  // Set while an admin keeps the person out for good: no session, no sign-in, until it is cleared.
  bannedAt: timestamp({ withTimezone: true }),
  // "Hiện truyện 18+" on the Tôi screen (spec 2026-12-13-pwa-18); off until the user confirms they are 18.
  showAdult: boolean().notNull().default(false),
  // Reader settings synced across devices (spec 2026-12-13-dong-bo-cai-dat-doc). Only written through readerSettingsSchema.
  readerSettings: jsonb().$type<ReaderSettings>(),
  // A picture the user uploaded (upload kind avatar). Better Auth's image keeps the Google picture, shown when this is null.
  avatarKey: text(),
  // The name new stories are credited to, as readers see it ("Nhóm ..." for a group); null uses the display name.
  authorName: text(),
  // Notification kinds the user turned off for push and email; storing the off ones means a kind added later starts on.
  mutedKinds: text({ enum: ['new_chapter', 'reply', 'system'] }).array().notNull().default([]),
  // Daily email digest: null is off, otherwise every notification up to this time has been covered.
  digestAt: timestamp({ withTimezone: true }),
}, (t) => [check('user_role_check', sql`${t.role} in ('reader','author','mod','admin')`)])

export const session = pgTable('session', {
  id: text().primaryKey(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
  ipAddress: text(),
  userAgent: text(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
}, (t) => [index().on(t.userId)])

export const account = pgTable('account', {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [index().on(t.userId)])

export const verification = pgTable('verification', {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [index().on(t.identifier)])

// Better Auth's own limiter for /api/auth; rateLimits below is ours for /api/v1.
export const rateLimit = pgTable('rate_limit', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: 'number' }).notNull(),
})

export const genres = pgTable('genres', {
  slug: text().primaryKey(),
  name: text().notNull(),
  position: integer().notNull(),
})

export const stories = pgTable('stories', {
  id: text().primaryKey(),
  // Tie-breaker for stable sorting when timestamps or counters are equal.
  seq: bigserial({ mode: 'number' }).notNull().unique(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  titleNorm: text().notNull(),
  type: text({ enum: ['text', 'comic'] }).notNull(),
  status: text({ enum: ['ongoing', 'completed'] }).notNull(),
  ownerId: text().references(() => user.id, { onDelete: 'set null' }),
  authorId: text().notNull(),
  authorName: text().notNull(),
  authorNorm: text().notNull(),
  translated: boolean().notNull().default(false),
  editorPick: boolean().notNull().default(false),
  summary: text().notNull().default(''),
  description: text().notNull().default(''),
  coverKey: text(),
  bannerKey: text(),
  chapterCount: integer().notNull().default(0),
  views: bigint({ mode: 'number' }).notNull().default(0),
  // Average and count of reviews, recomputed from the reviews table on every review write.
  rating: doublePrecision().notNull().default(0),
  ratingCount: integer().notNull().default(0),
  followers: integer().notNull().default(0),
  commentCount: integer().notNull().default(0),
  hasAudio: boolean().notNull().default(false),
  // New author stories wait for an admin; the default keeps every story that existed before moderation public.
  moderation: text({ enum: ['pending', 'approved', 'rejected'] }).notNull().default('approved'),
  moderationNote: text(),
  // 18+ content: kept out of public lists unless the viewer turned on showAdult.
  adult: boolean().notNull().default(false),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [
  check('stories_type_check', sql`${t.type} in ('text','comic')`),
  check('stories_status_check', sql`${t.status} in ('ongoing','completed')`),
  check('stories_moderation_check', sql`${t.moderation} in ('pending','approved','rejected')`),
  index().using('gin', t.titleNorm.op('gin_trgm_ops')),
  index().using('gin', t.authorNorm.op('gin_trgm_ops')),
  index().on(t.authorId),
  index().on(t.ownerId),
])

// Reads per story per Vietnam calendar day, beside the all-time stories.views: rankings sum a window of days.
// cron/cleanup keeps the last 35 days, so the table stays small on the free-tier DB.
export const storyDailyViews = pgTable('story_daily_views', {
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  day: date({ mode: 'string' }).notNull(),
  views: integer().notNull().default(0),
}, (t) => [primaryKey({ columns: [t.storyId, t.day] })])

export const storyGenres = pgTable('story_genres', {
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  genreSlug: text().notNull().references(() => genres.slug),
}, (t) => [primaryKey({ columns: [t.storyId, t.genreSlug] }), index().on(t.genreSlug)])

// Free tags (spec 2026-12-19 B3): one row per slug; a tag no story uses any more stays, suggestions skip it.
export const tags = pgTable('tags', {
  slug: text().primaryKey(),
  name: text().notNull(),
})

// position keeps the order the author typed them in.
export const storyTags = pgTable('story_tags', {
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  tagSlug: text().notNull().references(() => tags.slug),
  position: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.storyId, t.tagSlug] }), index().on(t.tagSlug)])

export const chapters = pgTable('chapters', {
  id: text().primaryKey(),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  n: integer().notNull(),
  title: text().notNull(),
  titleNorm: text().notNull(),
  status: text({ enum: ['draft', 'published', 'scheduled'] }).notNull(),
  paragraphs: text().array(),
  updatedAt: createdAt(),
  publishedAt: timestamp({ withTimezone: true }),
  // Set only while status is scheduled; publishDueChapters publishes the row once this time has passed.
  scheduledAt: timestamp({ withTimezone: true }),
}, (t) => [
  unique().on(t.storyId, t.n),
  index().on(t.storyId, t.status, t.n),
  index().on(t.status, t.scheduledAt),
  check('chapters_status_check', sql`${t.status} in ('draft','published','scheduled')`),
  index().using('gin', t.titleNorm.op('gin_trgm_ops')),
])

// Page and audio keys are indexed for the NOT EXISTS reference checks of upload release and cleanup.
export const chapterPages = pgTable('chapter_pages', {
  chapterId: text().notNull().references(() => chapters.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  key: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.chapterId, t.position] }), index().on(t.key)])

export const chapterAudio = pgTable('chapter_audio', {
  chapterId: text().primaryKey().references(() => chapters.id, { onDelete: 'cascade' }),
  key: text().notNull(),
  durationSec: integer().notNull(),
  sizeBytes: bigint({ mode: 'number' }).notNull(),
  narrator: text().notNull(),
}, (t) => [index().on(t.key)])

export const uploads = pgTable('uploads', {
  key: text().primaryKey(),
  ownerId: text().references(() => user.id, { onDelete: 'set null' }),
  kind: text({ enum: ['cover', 'page', 'audio', 'banner', 'avatar'] }).notNull(),
  sizeBytes: bigint({ mode: 'number' }).notNull(),
  status: text({ enum: ['pending', 'attached', 'orphaned'] }).notNull().default('pending'),
  createdAt: createdAt(),
}, (t) => [
  check('uploads_kind_check', sql`${t.kind} in ('cover','page','audio','banner','avatar')`),
  check('uploads_status_check', sql`${t.status} in ('pending','attached','orphaned')`),
  index().on(t.ownerId, t.status),
])

export const comments = pgTable('comments', {
  id: text().primaryKey(),
  seq: bigserial({ mode: 'number' }).notNull(),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  parentId: text().references((): AnyPgColumn => comments.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  body: text().notNull(),
  chapterN: integer(),
  likes: integer().notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index().on(t.storyId, t.createdAt), index().on(t.parentId), index().on(t.userId, t.createdAt)])

export const commentLikes = pgTable('comment_likes', {
  commentId: text().notNull().references(() => comments.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.commentId, t.userId] }), index().on(t.userId)])

export const commentReports = pgTable('comment_reports', {
  commentId: text().notNull().references(() => comments.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  reason: text().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.commentId, t.userId] })])

// One review per user per story; body is '' when the reader only gave stars.
export const reviews = pgTable('reviews', {
  id: text().primaryKey(),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  stars: integer().notNull(),
  body: text().notNull().default(''),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [
  unique().on(t.storyId, t.userId),
  index().on(t.storyId, t.updatedAt),
  check('reviews_stars_check', sql`${t.stars} between 1 and 5`),
])

export const reviewReports = pgTable('review_reports', {
  reviewId: text().notNull().references(() => reviews.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  reason: text().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.reviewId, t.userId] })])

// One open error report per reader per chapter; the owner or a moderator closing it deletes the rows (spec 2026-12-19 B4).
export const chapterReports = pgTable('chapter_reports', {
  chapterId: text().notNull().references(() => chapters.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  reason: text({ enum: ['typo', 'missing', 'order', 'media', 'other'] }).notNull(),
  note: text(),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.chapterId, t.userId] }),
  check('chapter_reports_reason_check', sql`${t.reason} in ('typo','missing','order','media','other')`),
])

// Reports of a whole story and of a person: one open report per reporter, like chapter_reports. Closing them deletes the rows.
export const storyReports = pgTable('story_reports', {
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  reason: text({ enum: ['sexual', 'rating', 'violence', 'illegal', 'spam', 'other'] }).notNull(),
  note: text(),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.storyId, t.userId] }),
  check('story_reports_reason_check', sql`${t.reason} in ('sexual','rating','violence','illegal','spam','other')`),
])

// reportedId is the person the report is about, userId the one who sent it.
export const userReports = pgTable('user_reports', {
  reportedId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  reason: text({ enum: ['harass', 'spam', 'profile', 'impersonate', 'other'] }).notNull(),
  note: text(),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.reportedId, t.userId] }),
  check('user_reports_reason_check', sql`${t.reason} in ('harass','spam','profile','impersonate','other')`),
])

// userId no longer sees blockedId's comments, replies and reviews (spec 2026-12-22 6.10). The key serves every filter lookup;
// the index serves the cascade when the blocked account is deleted.
export const userBlocks = pgTable('user_blocks', {
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  blockedId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.blockedId] }), index().on(t.blockedId)])

export const follows = pgTable('follows', {
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.storyId] }), index().on(t.storyId)])

export const readingProgress = pgTable('reading_progress', {
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  readN: integer(),
  // Place inside chapter readN: a 0–1 share of its height, or the page in comic page mode.
  readOffset: doublePrecision(),
  readPage: integer(),
  listenN: integer(),
  listenPositionSec: integer(),
  lastReadAt: timestamp({ withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.userId, t.storyId] })])

export const notifications = pgTable('notifications', {
  id: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  kind: text({ enum: ['new_chapter', 'reply', 'system'] }).notNull(),
  text: text().notNull(),
  href: text().notNull(),
  read: boolean().notNull().default(false),
  createdAt: createdAt(),
  // This table is also the push queue: false waits for deliverPushes, which claims rows by setting it.
  pushed: boolean().notNull().default(false),
}, (t) => [
  check('notifications_kind_check', sql`${t.kind} in ('new_chapter','reply','system')`),
  index().on(t.userId, t.createdAt),
  index('notifications_unpushed_index').on(t.createdAt).where(sql`not ${t.pushed}`),
])

// One browser that turned push on. Tied to the session, so signing out or resetting the password (both delete sessions)
// stops it on the server without help from the browser.
export const pushSubscriptions = pgTable('push_subscriptions', {
  endpoint: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  sessionId: text().notNull().references(() => session.id, { onDelete: 'cascade' }),
  p256dh: text().notNull(),
  auth: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId), index().on(t.sessionId)])

// One phone whose app turned push on, by its Expo push token. Tied to the session like the browsers above.
export const pushDevices = pgTable('push_devices', {
  token: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  sessionId: text().notNull().references(() => session.id, { onDelete: 'cascade' }),
  platform: text({ enum: ['android', 'ios'] }).notNull(),
  createdAt: createdAt(),
}, (t) => [check('push_devices_platform_check', sql`${t.platform} in ('android','ios')`), index().on(t.userId), index().on(t.sessionId)])

// Messages Expo accepted. Whether they arrived is asked 15 minutes later, by id; asking takes the row out. createdAt is the
// time just before the message was sent.
export const pushTickets = pgTable('push_tickets', {
  id: text().primaryKey(),
  token: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.createdAt)])

export const rateLimits = pgTable('rate_limits', {
  key: text().notNull(),
  windowStart: timestamp({ withTimezone: true }).notNull(),
  count: integer().notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })])

export const usageAlerts = pgTable('usage_alerts', {
  kind: text().primaryKey(),
  raisedAt: timestamp({ withTimezone: true }).notNull(),
})

// A rights holder's request to take a story down. Admins decide; removing sets the story to rejected.
export const copyrightClaims = pgTable('copyright_claims', {
  id: text().primaryKey(),
  storyId: text().notNull().references(() => stories.id, { onDelete: 'cascade' }),
  userId: text().references(() => user.id, { onDelete: 'set null' }),
  name: text().notNull(),
  email: text().notNull(),
  description: text().notNull(),
  evidenceUrl: text(),
  status: text({ enum: ['open', 'removed', 'dismissed'] }).notNull().default('open'),
  createdAt: createdAt(),
  decidedAt: timestamp({ withTimezone: true }),
  decidedBy: text().references(() => user.id, { onDelete: 'set null' }),
}, (t) => [check('copyright_claims_status_check', sql`${t.status} in ('open','removed','dismissed')`)])

// A reader's request to become an author; admins decide. One pending request per user, enforced here so two
// concurrent submissions cannot both pass the service check.
export const authorApplications = pgTable('author_applications', {
  id: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  penName: text().notNull(),
  intro: text().notNull(),
  sampleUrl: text(),
  status: text({ enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'),
  note: text(),
  createdAt: createdAt(),
  decidedAt: timestamp({ withTimezone: true }),
  decidedBy: text().references(() => user.id, { onDelete: 'set null' }),
}, (t) => [
  check('author_applications_status_check', sql`${t.status} in ('pending','approved','rejected')`),
  uniqueIndex('author_applications_one_pending').on(t.userId).where(sql`status = 'pending'`),
  index().on(t.userId, t.createdAt),
])
