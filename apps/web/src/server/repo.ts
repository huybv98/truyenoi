import type { AdminReport, AdminUser, AuthorChapterReport, AuthorRef, BlockedUser, ChapterAudio, ChapterReportReason, ClaimStatus, Comment, Genre, Moderation, Notification, ReadMode, ReaderSettings, ReportKind, Review, Role, SortKey, StoryDetail, StoryQuery, StoryReportReason, StoryStatus, StoryType, Tag, UploadKind, UserReportReason } from '@truyenoi/api/types'
import type { NoticeSource } from '@/lib/notice-text'
import type { AppDevice } from '@/server/expo-push'
import type { PushTarget } from '@/server/push-send'
import { pgRepo } from '@/server/db/repo'
import { mockRepo } from '@/server/mock/repo'

// Query-shaped so a SQL backend can filter, sort, page and count in the database; services keep permissions, validation and mapping.
// Tags live beside the row (storyTags), so the many places that build or list rows carry no tag join.
export type StoryRow = Omit<StoryDetail, 'viewer' | 'latestChapters' | 'firstAudioN' | 'tags'> & { ownerId: string | null; coverKey: string | null; moderation: Moderation; moderationNote: string | null }
// Who looks at a story page: a story that is not approved is visible only to its owner, mods and admins.
export interface StoryViewer { id: string; role: Role }
export interface PageRef { key: string; width: number; height: number }
export type ChapterStatus = 'draft' | 'published' | 'scheduled'
export interface ChapterRow {
  id: string; storyId: string; n: number; title: string; status: ChapterStatus
  updatedAt: string; publishedAt: string | null; scheduledAt: string | null; audio: ChapterAudio | null; audioKey: string | null
  paragraphs?: string[]; pages?: PageRef[] // absent on seeded mock chapters, whose body is generated
}
export type CommentRow = Omit<Comment, 'replies' | 'likedByViewer'> & { storyId: string; parentId: string | null }
export interface ReportRow { commentId: string; userId: string; reason: string; createdAt: string }
export type ReviewRow = Review & { storyId: string }
export interface ChapterReportRow { chapterId: string; userId: string; reason: ChapterReportReason; note: string | null; createdAt: string }
export interface StoryReportRow { storyId: string; userId: string; reason: StoryReportReason; note: string | null; createdAt: string }
export interface UserReportRow { reportedId: string; userId: string; reason: UserReportReason; note: string | null; createdAt: string } // userId reports reportedId
export interface ReviewReportRow { reviewId: string; userId: string; reason: string; createdAt: string }
// offset (0–1 of the chapter's height) or page (comic page mode): where in chapter n the reader is; read mode only.
export interface ProgressStep { mode: ReadMode; n: number; positionSec: number; offset: number | null; page: number | null; force: boolean; at: string }
export interface ProgressRow { read: number | null; readOffset: number | null; readPage: number | null; listen: number | null; listenPositionSec: number | null; lastReadAt: string | null }
export interface ChapterBody { paragraphs?: string[]; pages?: { url: string; width: number; height: number }[] }
// showAdult: the viewer's setting; 18+ stories are left out unless it is true.
export type StoryFilter = Omit<StoryQuery, 'sort' | 'period' | 'page' | 'pageSize'> & { showAdult?: boolean }
export interface PageArgs { page: number; pageSize: number } // already clamped by the service
export interface Rows<T> { rows: T[]; total: number }
export interface NewStory { slug: string; title: string; type: StoryType; status: StoryStatus; translated: boolean; description: string; summary: string; genres: string[]; coverKey: string | null; ownerId: string; author: AuthorRef; now: string; moderation: Moderation; adult?: boolean } // adult defaults to false
export type StoryPatch = Partial<Pick<StoryRow, 'title' | 'type' | 'status' | 'translated' | 'description' | 'summary' | 'coverKey' | 'moderation' | 'moderationNote' | 'adult' | 'editorPick' | 'author'>> & { genres?: string[]; bannerKey?: string | null } // bannerKey null removes the banner
export interface NewChapter { storyId: string; n: number; title: string; paragraphs?: string[]; pages?: PageRef[]; now: string }
export type ChapterPatch = Partial<Pick<ChapterRow, 'n' | 'title' | 'paragraphs' | 'pages'>> & { now: string }
export interface AudioInput { key: string; durationSec: number; sizeBytes: number; narrator: string }
export interface ApplicationRow {
  id: string; userId: string; penName: string; intro: string; sampleUrl: string | null; status: Moderation; note: string | null
  createdAt: string; decidedAt: string | null; decidedBy: string | null
}
export type ApplicationWithUser = ApplicationRow & { user: { name: string; email: string } }
export interface ClaimRow {
  id: string; storyId: string; userId: string | null; name: string; email: string; description: string; evidenceUrl: string | null; status: ClaimStatus
  createdAt: string; decidedAt: string | null; decidedBy: string | null
}
// A system notification written in the same transaction as the decision it reports.
export interface NewNotice { userId: string; text: string; href: string; now: string }
// avatarUrl: the uploaded picture (avatarKey) if any, else the Google picture, else null. authorName: the default author of new stories, null when not set.
export type UserRow = AdminUser & { showAdult: boolean; readerSettings: ReaderSettings | null; avatarKey: string | null; avatarUrl: string | null; authorName: string | null }
export interface UserPatch { role?: Role; imageQuotaBytes?: number | null; audioQuotaBytes?: number | null; mutedUntil?: null; bannedAt?: null } // mutedUntil: null lifts a mute, bannedAt: null a ban
// ownerId is who the file is billed to (the story owner, else the uploader).
// One Vietnam calendar day of activity (stats page). users: accounts created; chapters: chapters first published that day.
export interface DayCounts { day: string; users: number; stories: number; chapters: number; comments: number; reviews: number; views: number }
export interface StoryDayCounts { storyId: string; day: string; views: number; follows: number; chapters: number; comments: number; reviews: number }
export interface UploadRow { key: string; ownerId: string | null; kind: UploadKind; sizeBytes: number; status: 'pending' | 'attached' | 'orphaned'; createdAt: string }

export interface PushDevice { endpoint: string; userId: string; sessionId: string; p256dh: string; auth: string; now: string }
// A claimed notification with the browsers (targets) and phones (devices) to send it to. storyId: the story its href opens, null when there is none.
export type PendingPush = NoticeSource & { id: string; storyId: string | null; targets: PushTarget[]; devices: AppDevice[] }
// items: the latest 20 of the `total` notices the digest covers, newest first.
export interface DigestRow { userId: string; email: string; total: number; items: NoticeSource[] }

export interface Repo {
  // Public lists (queryStories, relatedStories, searchAuthors, listRecentComments) hold approved stories only; queryStories,
  // relatedStories and listRecentComments also leave out 18+ stories unless showAdult is true.
  // chapterCount > 0 only; ties keep insertion order. With `since` (a Vietnam day, YYYY-MM-DD) `sort` is ignored:
  // reads on days >= since first, then all-time views, and every row carries periodViews.
  queryStories(f: StoryFilter, sort: SortKey, p: PageArgs, since?: string): Promise<Rows<StoryRow>>
  relatedStories(storyId: string, limit: number, showAdult?: boolean): Promise<StoryRow[]>
  searchAuthors(nq: string, limit: number): Promise<AuthorRef[]> // nq already norm()-ed
  // visibleTo undefined: any story (author area, slug checks). null or a viewer: a story that is not approved only for its owner, a mod or an admin.
  findStoryBySlug(slug: string, visibleTo?: StoryViewer | null): Promise<StoryRow | null>
  findStoryById(id: string): Promise<StoryRow | null>
  findStoriesByIds(ids: string[]): Promise<StoryRow[]>
  listStoriesByOwner(ownerId: string): Promise<StoryRow[]> // includes unpublished
  duplicatePairs(): Promise<{ story: StoryRow; original: StoryRow }[]>
  // The whole normalized title and the type match; oldest first, ties in insertion order; only what the viewer may see (as in findStoryBySlug).
  sameTitleStories(o: { titleNorm: string; type: StoryType; viewer: StoryViewer; limit: number }): Promise<StoryRow[]>
  insertStory(s: NewStory): Promise<string> // returns id
  updateStory(id: string, patch: StoryPatch): Promise<void> // never touches counters
  deleteStory(id: string): Promise<void> // also drops its chapters, comments, likes, reports, reviews, follows, progress and daily reads
  queryModeration(o: { moderation: Moderation } & PageArgs): Promise<Rows<StoryRow>> // oldest first, ties in insertion order
  // Only a pending story changes; the notice goes out in the same transaction. false when the story was not pending.
  decideStory(id: string, d: { moderation: 'approved' | 'rejected'; note: string | null; notice: NewNotice | null }): Promise<boolean>
  // The admin story table: every story whatever its moderation, newest first, ties in insertion order; nq (norm()-ed) matches title or author,
  // notes the ones whose moderation note is one of them.
  queryAdminStories(o: { nq?: string; moderation?: Moderation; notes?: string[]; adult?: boolean } & PageArgs): Promise<Rows<StoryRow>>
  // Only a story still rejected with exactly this note changes: approved again, note cleared, the notice in the same transaction.
  restoreStory(id: string, d: { note: string; notice: NewNotice | null }): Promise<boolean>
  incrementViews(storyId: string, day: string): Promise<void> // views + 1 and that day's reads + 1, atomically
  deleteDailyViews(before: string): Promise<void> // daily reads on days before `before`
  listGenres(): Promise<Genre[]>
  // A genre keeps its slug for good; position orders every genre list.
  insertGenre(g: Genre): Promise<void> // appended last; a slug already taken is a 409
  renameGenre(slug: string, name: string): Promise<boolean> // false when there is no such genre
  reorderGenres(slugs: string[]): Promise<boolean> // positions follow the list; false, nothing written, unless it is exactly the current slugs
  // null: no such genre. Otherwise the stories (any moderation) still using it: nothing is deleted unless that is 0.
  deleteGenre(slug: string): Promise<number | null>

  // Free tags, in the order the author typed them. setStoryTags replaces the list; a slug already stored keeps its stored name.
  storyTags(storyId: string): Promise<Tag[]>
  setStoryTags(storyId: string, tags: Tag[]): Promise<void>
  // Tags whose slug contains `part` (already slugified) and that some story uses: most-used first, then slug order.
  searchTags(part: string, limit: number): Promise<Tag[]>

  listChapterPage(storyId: string, o: { q?: string; sort: 'asc' | 'desc' } & PageArgs): Promise<Rows<ChapterRow>> // published
  listAuthorChapterPage(storyId: string, o: { status?: ChapterStatus } & PageArgs): Promise<Rows<ChapterRow>> // unpublished (draft, scheduled) first, then n desc
  latestChapters(storyId: string, limit: number): Promise<ChapterRow[]> // published, n desc
  chapterNeighbours(storyId: string, n: number, audioOnly: boolean): Promise<{ prevN: number | null; nextN: number | null }>
  findChapter(storyId: string, n: number): Promise<ChapterRow | null>
  findChapterById(id: string): Promise<ChapterRow | null>
  insertChapter(c: NewChapter): Promise<ChapterRow> // status draft
  updateChapter(id: string, patch: ChapterPatch): Promise<ChapterRow>
  publishChapter(id: string, now: string): Promise<ChapterRow> // story: chapterCount = max published n, updatedAt = now, hasAudio
  // at sets status scheduled, null returns the chapter to draft. Only a draft or scheduled row changes, so a chapter that
  // was published meanwhile (publishDueChapters) is never pulled back.
  scheduleChapter(id: string, at: string | null, now: string): Promise<ChapterRow>
  // Publishes every scheduled chapter due by now as publishChapter would, dated at its scheduled time (story updatedAt
  // never moves back). Concurrent calls publish and notify each chapter once. Returns how many were published.
  // Chapters of a story whose owner is banned stay scheduled; after an unban the next call publishes the overdue ones.
  publishDueChapters(now: string): Promise<number>
  setChapterAudio(id: string, audio: AudioInput | null, now: string): Promise<ChapterRow> // story.hasAudio
  // Under the story lock: the chapter goes with its pages, audio and error reports; chapterCount and hasAudio are recomputed,
  // its new_chapter notifications deleted and its files released; read and listen progress past the new last chapter moves to
  // it (null when none is left) without its place. A chapter already gone is not an error.
  deleteChapter(id: string): Promise<void>
  getChapterBody(story: StoryRow, chapter: ChapterRow): Promise<ChapterBody>

  // viewerId: comments and reviews by people this viewer has blocked are left out, a blocked root comment with its replies.
  listCommentPage(storyId: string, o: { chapterN?: number; sort: 'new' | 'top'; viewerId: string | null } & PageArgs): Promise<{ roots: CommentRow[]; replies: CommentRow[]; likedIds: string[]; total: number }>
  countComments(storyId: string, o: { chapterN?: number; viewerId: string | null }): Promise<number> // replies included
  listRecentComments(limit: number, showAdult?: boolean, viewerId?: string | null): Promise<CommentRow[]> // top-level only, on approved stories, newest first
  findComment(id: string): Promise<CommentRow | null>
  insertComment(c: Omit<CommentRow, 'id' | 'likes'>): Promise<CommentRow> // story.commentCount + 1; a reply notifies the parent's writer unless they blocked the replier
  // Anti-spam: this user's comments created and non-empty reviews updated at or after `since`, in no particular order.
  recentUserTexts(userId: string, since: string): Promise<{ kind: 'comment' | 'review'; storyId: string; body: string }[]>
  setLike(commentId: string, userId: string, on: boolean): Promise<number> // likes after; no change when already in that state
  insertReport(r: ReportRow): Promise<void>

  listReviewPage(storyId: string, p: PageArgs & { viewerId: string | null }): Promise<Rows<ReviewRow>> // updatedAt newest first
  findReview(storyId: string, userId: string): Promise<ReviewRow | null>
  findReviewById(id: string): Promise<ReviewRow | null>
  // Creates or updates this user's review; story.rating and ratingCount are recomputed from all its reviews in the same transaction.
  saveReview(r: { storyId: string; user: Review['user']; stars: number; body: string; now: string }): Promise<ReviewRow>
  deleteReview(storyId: string, userId: string): Promise<void> // recomputes like saveReview; no review is not an error
  insertReviewReport(r: ReviewReportRow): Promise<void> // one per user per review; reporting again is not an error

  // One row per reported item of the given kinds (all when omitted), body in full: most reports first, then the latest report;
  // ties by kind, then id.
  queryReports(p: PageArgs & { kinds?: ReportKind[] }): Promise<Rows<AdminReport>>
  // Deletes the item (a comment with its replies) and so its reports, under the story lock: commentCount drops by the comments
  // removed, rating is recomputed. muteUntil keeps the writer from commenting and reviewing until then; a longer mute stays.
  // Kind user: nothing is deleted but the reports; the person is muted. Kinds chapter and story: false, nothing changes.
  // false when the item is gone or has no reports left (already handled).
  hideReported(kind: ReportKind, id: string, muteUntil: string | null): Promise<boolean>
  dismissReports(kind: ReportKind, id: string): Promise<boolean> // drops the item's reports; false when there were none
  insertStoryReport(r: StoryReportRow): Promise<void> // one per user per story; reporting again is not an error and changes nothing
  insertUserReport(r: UserReportRow): Promise<void> // one per user per person; reporting again is not an error and changes nothing
  // Under the story lock: drops the story's reports and rejects it with `note`, the notice in the same transaction. A story already
  // rejected keeps its state and note, and no notice goes out. false when it has no reports left (already handled).
  takeDownReported(storyId: string, d: { note: string; notice: NewNotice | null }): Promise<boolean>
  findMutedUntil(userId: string): Promise<string | null>
  // Chapter error reports (kind 'chapter' above: hideReported never deletes a chapter, dismissReports closes its reports).
  // Locks the chapter row first, so reports racing on one chapter send its owner one notice: `notice` goes out unless that
  // user already has a notice with the same href created at or after `since`. false when this user already has an open report.
  insertChapterReport(r: ChapterReportRow, notice: (NewNotice & { since: string }) | null): Promise<boolean>
  listChapterReports(storyId: string): Promise<AuthorChapterReport[]> // chapters with open reports: latest report first, then n

  // Blocking again keeps the first date. A 501st person is a 409, also when two requests race; an account that is gone is a 404.
  setBlocked(userId: string, blockedId: string, on: boolean, now: string): Promise<void>
  listBlocked(userId: string): Promise<BlockedUser[]> // newest first
  isBlocked(userId: string, byId: string): Promise<boolean>

  isFollowing(userId: string, storyId: string): Promise<boolean>
  setFollowing(userId: string, storyId: string, on: boolean): Promise<void> // followers ± 1 only when state changes
  listFollowing(userId: string): Promise<string[]>
  getProgress(userId: string, storyId: string): Promise<ProgressRow | null>
  setProgress(userId: string, storyId: string, row: ProgressRow): Promise<void>
  // One atomic write of the mode's own columns (read: read, readOffset, readPage; listen: listen and its position) and lastReadAt; the other mode is
  // untouched. Without force, n below the stored n of that mode changes nothing.
  advanceProgress(userId: string, storyId: string, p: ProgressStep): Promise<void>
  listProgress(userId: string): Promise<{ storyId: string; progress: ProgressRow }[]>

  listNotificationPage(userId: string, p: PageArgs): Promise<Rows<Notification>> // newest first
  countUnreadNotifications(userId: string): Promise<number>
  markNotificationRead(userId: string, id: string): Promise<boolean> // false when the id is not this user's; an already read row is true
  markAllNotificationsRead(userId: string): Promise<void>
  markChapterNotificationsRead(userId: string, slug: string, upToN: number): Promise<void> // new_chapter rows for /truyen/{slug}/chuong/{n}, n <= upToN
  deleteNotifications(before: string): Promise<void> // created before `before`

  // digestAt null: the email digest is off.
  getNotifySettings(userId: string): Promise<{ mutedKinds: Notification['kind'][]; digestAt: string | null; emailVerified: boolean } | null>
  saveNotifySettings(userId: string, p: { mutedKinds?: Notification['kind'][]; digestAt?: string | null }): Promise<void> // absent = unchanged

  // Keyed by endpoint: registering again moves it to the given user and session. Keeps each user's 10 latest devices.
  savePushSubscription(s: PushDevice): Promise<void>
  deletePushSubscription(endpoint: string): Promise<void> // unknown endpoints are not an error
  // The same for the phones of the app, keyed by token and counted apart from the browsers.
  savePushDevice(d: AppDevice & { userId: string; sessionId: string; now: string }): Promise<void>
  // With `sentAt` only when it registered no later than that: a refusal of an older message says nothing about it now.
  deletePushDevice(token: string, sentAt?: string): Promise<void>
  saveTickets(rows: { id: string; token: string }[], sentAt: string): Promise<void> // an id that is there already stays as it is
  // Takes out up to `limit` tickets sent at or before `before`, oldest first. Concurrent calls never share one.
  takeTickets(before: string, limit: number): Promise<{ id: string; token: string; sentAt: string }[]>
  deleteTickets(before: string): Promise<void> // sent before `before`
  deleteSessions(before: string): Promise<void> // expired before `before`; the browsers and phones tied to them go too

  // Claims (marks as sent) and returns the oldest `limit` waiting notifications. Ones that must not be pushed are marked too
  // but left out: read, of a muted kind, created before `since`, or whose user has neither a browser nor a phone. Concurrent calls never share a row.
  claimPushes(limit: number, since: string): Promise<PendingPush[]>

  // People due an email: digest on, address verified, and an unread notice of a kind they receive created in (digestAt, now].
  // Oldest digestAt first.
  listDigests(limit: number, now: string): Promise<DigestRow[]>
  finishDigest(userId: string, at: string): Promise<void> // digestAt = at, unless the user has turned the digest off

  // Fixed window starting at floor(now / windowSec); returns the hits in that window including this one.
  // by 0 reads the window's count without adding a hit.
  hitRateLimit(key: string, windowSec: number, now: string, by?: number): Promise<number>
  deleteRateLimits(before: string): Promise<void> // windows that started before `before`

  findLatestApplication(userId: string): Promise<ApplicationRow | null> // newest by createdAt
  findApplication(id: string): Promise<ApplicationRow | null>
  // status pending; a second pending application of the same user is a 409, also when two requests race
  insertApplication(a: { userId: string; penName: string; intro: string; sampleUrl: string | null; now: string }): Promise<ApplicationRow>
  queryApplications(o: { status?: Moderation } & PageArgs): Promise<Rows<ApplicationWithUser>> // oldest first
  // Only a pending application changes. Approval also makes the user an author (an admin keeps admin); the notice goes out
  // in the same transaction. authorName, sent with an approval, becomes the default author of an account that has none.
  // false when it was not pending.
  decideApplication(id: string, d: { status: 'approved' | 'rejected'; authorName?: string; note: string | null; by: string; now: string; notice: NewNotice }): Promise<boolean>

  insertClaim(c: { storyId: string; userId: string; name: string; email: string; description: string; evidenceUrl: string | null; now: string }): Promise<ClaimRow> // open
  findClaim(id: string): Promise<ClaimRow | null>
  queryClaims(o: { status: ClaimStatus } & PageArgs): Promise<Rows<ClaimRow & { story: { slug: string; title: string } }>> // oldest first
  // Only an open claim changes. Removing also rejects the story with `note` and closes every other open claim of it as removed;
  // the notice goes out in the same transaction. false when it was not open.
  decideClaim(id: string, d: { status: 'removed' | 'dismissed'; by: string; now: string; note: string | null; notice: NewNotice | null }): Promise<boolean>

  findUser(id: string): Promise<UserRow | null>
  findUserByEmail(email: string): Promise<AdminUser | null> // exact match; emails are stored lowercased
  queryUsers(o: { nq?: string; role?: Role } & PageArgs): Promise<Rows<AdminUser>>
  updateUser(id: string, patch: UserPatch): Promise<AdminUser | null>
  // One transaction: the ban (one already there keeps its time), the end of their sessions with the push devices on them, and
  // of the open reports about them. false when there is no such user. An admin is refused with a 409, by the role stored then.
  banUser(id: string, at: string): Promise<boolean>
  // One transaction: a new avatar key is attached and the old one released; avatarKey null removes the picture.
  updateProfile(userId: string, p: { name?: string; avatarKey?: string | null; authorName?: string | null }): Promise<void>
  // One transaction: the user and everything of theirs, their stories as deleteStory does, and the replies under their comments.
  // Counters of other people's stories and comments are recounted from the rows left; copyright claims they sent stay with
  // userId null; their files are released. false when there is no such user (any more).
  // An admin is refused with a 409, by the role stored at that moment.
  deleteAccount(userId: string): Promise<boolean>
  setShowAdult(userId: string, on: boolean): Promise<void>
  // Ignored when s.updatedAt is older than the stored copy; a part s leaves out keeps its stored value. Returns what is stored afterwards.
  saveReaderSettings(userId: string, s: ReaderSettings): Promise<ReaderSettings>

  // pending: author applications and stories waiting, reported items, open copyright claims
  adminCounts(): Promise<{ users: number; stories: number; chapters: number; authors: number; pending: number }>
  // Days from `since` (YYYY-MM-DD, Vietnam time) to today that have any activity, in any order; empty days are left out.
  dailyStats(since: string): Promise<DayCounts[]>
  // Days from `since` (Vietnam day) that have any activity of these stories, in any order; empty days are left out.
  // follows counts the people still following, on the day they started.
  storyDailyStats(storyIds: string[], since: string): Promise<StoryDayCounts[]>
  // One row per chapter n that is some reader's place (the higher of the chapter they read and the one they listen to), in any order.
  // stopped: of those, the ones quiet since before `before` (ISO) although a later chapter was already published by then.
  readerPlaces(storyId: string, before: string): Promise<{ n: number; readers: number; stopped: number }[]>
  storageUsed(ownerId?: string): Promise<{ image: number; audio: number }> // undefined = whole system, orphaned included; an owner excludes orphaned
  dbSizeBytes(): Promise<number>
  // Usage alerts currently raised ('r2' | 'db' | 'worker'), so a crossing is reported once.
  listAlerts(): Promise<string[]>
  // Records the alert and, only if it was not already raised, sends every admin one system notification, in one transaction.
  raiseAlert(kind: string, now: string, text: string, href: string): Promise<boolean> // true when this call raised it
  clearAlert(kind: string): Promise<void>

  // Upload bookkeeping. Repo writes that add or drop a key attach or orphan it themselves, in the same transaction.
  insertUpload(u: Omit<UploadRow, 'status'>): Promise<void> // status pending
  findUploads(keys: string[]): Promise<UploadRow[]>
  confirmUploadSize(key: string, sizeBytes: number): Promise<void> // the measured size replaces the declared one
  markUploads(keys: string[], status: 'orphaned'): Promise<void>
  listCleanup(now: string): Promise<string[]> // orphaned, or pending for over 24 hours; never a key something still references; at most 1000
  deleteUploads(keys: string[], now: string): Promise<UploadRow[]> // re-checks listCleanup's rule; returns the rows actually deleted
  // Rows whose object the store failed to delete, back as orphaned (billed to no one) so the next cleanup retries them.
  insertOrphans(rows: Pick<UploadRow, 'key' | 'kind' | 'sizeBytes' | 'createdAt'>[]): Promise<void>
}

// MOCK unset or '1' selects mock data (README: default on), '0' the Postgres backend; anything else is a typo, so it throws.
export const isMockMode = () => process.env.MOCK === undefined || process.env.MOCK === '1'

export function getRepo(): Repo {
  if (isMockMode()) return mockRepo
  if (process.env.MOCK === '0') return pgRepo
  throw new Error('MOCK must be 0 or 1')
}
