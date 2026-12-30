import type { Genre, Notification, ReaderSettings, Tag } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import type { ApplicationRow, ChapterReportRow, ChapterRow, ClaimRow, CommentRow, NewNotice, PageArgs, ProgressRow, ReportRow, ReviewReportRow, ReviewRow, Rows, StoryReportRow, StoryRow, UserReportRow } from '@/server/repo'
import { mockDb, type MockComment, MOCK_USER_ID, type SeedUser } from './data'

// In-memory store behind the mock Repo, shared by its method modules.

export interface State {
  stories: StoryRow[]
  chapters: Map<string, ChapterRow[]> // built lazily per story
  comments: CommentRow[]
  likes: Set<string> // `${commentId}|${userId}`
  reports: ReportRow[]
  reviews: ReviewRow[]
  reviewReports: ReviewReportRow[]
  chapterReports: ChapterReportRow[]
  storyReports: StoryReportRow[]
  userReports: UserReportRow[]
  dailyViews: Map<string, number> // `${storyId}|${day}`
  users: SeedUser[] // mutedUntil comes from mutes, bannedAt from bans
  applications: ApplicationRow[]
  blocks: { userId: string; blockedId: string; createdAt: string }[]
  follows: Map<string, Map<string, string>> // userId -> storyId -> followed at (ISO)
  progress: Map<string, ProgressRow> // `${userId}|${storyId}`
  notificationReads: Map<string, Set<string>> // userId -> ids read; the seed rows themselves are shared and never mutated
  mutes: Map<string, string> // userId -> muted until (ISO)
  bans: Map<string, string> // userId -> banned since (ISO)
  avatars: Map<string, string> // userId -> picture URL set through updateProfile
  authorNames: Map<string, string> // userId -> default author name
  showAdult: Set<string> // userIds that turned on "Hiện truyện 18+"
  readerSettings: Map<string, ReaderSettings>
  notify: Map<string, { mutedKinds: Notification['kind'][]; digestAt: string | null }>
  claims: ClaimRow[]
  genres: Genre[] // list order is position order
  tags: Tag[]
  storyTags: Map<string, string[]> // storyId -> tag slugs in the author's order
  notices: (Notification & { userId: string })[] // per-user rows from moderation decisions, on top of the shared seed rows
  seq: number
}

function initState(): State {
  const comments: CommentRow[] = []
  for (const c of mockDb.comments) {
    const row = (x: MockComment, parentId: string | null): CommentRow => ({ id: x.id, user: x.user, body: x.body, chapterN: x.chapterN, likes: x.likes, createdAt: x.createdAt, storyId: c.storyId, parentId })
    comments.push(row(c, null))
    for (const r of c.replies) comments.push(row({ ...r, storyId: c.storyId }, c.id))
  }
  const progress = new Map<string, ProgressRow>()
  for (const s of mockDb.stories) {
    const p = s.progress
    if (p.read !== null || p.listen !== null) progress.set(`${MOCK_USER_ID}|${s.id}`, { read: p.read, readOffset: null, readPage: null, listen: p.listen, listenPositionSec: p.listen === null ? null : 0, lastReadAt: p.lastReadAt })
  }
  return {
    // Shallow copies are enough: writes assign fields or replace rows, never mutate nested values.
    // A seeded cover is already a URL, so it doubles as the key the edit form sends back.
    stories: mockDb.stories.map((s) => ({ ...s, coverKey: s.coverUrl })),
    chapters: new Map(),
    comments,
    likes: new Set(),
    reports: mockDb.commentReports.map((r) => ({ ...r })),
    reviews: mockDb.reviews.map((r) => cp(r)),
    reviewReports: mockDb.reviewReports.map((r) => ({ ...r })),
    chapterReports: [],
    storyReports: [],
    userReports: [],
    dailyViews: new Map(mockDb.dailyViews.map((r) => [dayKey(r.storyId, vnDay(new Date(), r.daysAgo)), r.views])),
    users: mockDb.users.map((u) => ({ ...u })),
    applications: mockDb.authorApplications.map((a) => ({ ...a })),
    blocks: [],
    follows: new Map([[MOCK_USER_ID, new Map([...mockDb.followed].map((id) => [id, mockDb.followedAt]))]]),
    progress,
    notificationReads: new Map(),
    mutes: new Map(),
    bans: new Map(),
    avatars: new Map(),
    authorNames: new Map(),
    showAdult: new Set(),
    readerSettings: new Map(),
    notify: new Map(),
    claims: mockDb.copyrightClaims.map((c) => ({ ...c })),
    genres: mockDb.genres.map((g) => ({ ...g })),
    tags: [...new Map(mockDb.storyTags.flatMap((s) => s.tags).map((t) => [t.slug, { ...t }])).values()],
    storyTags: new Map(mockDb.storyTags.map((s) => [s.storyId, s.tags.map((t) => t.slug)])),
    notices: [],
    seq: 1000,
  }
}

// Kept on globalThis because Next bundles route handlers and pages separately; module-level state would diverge between them.
const g = globalThis as { __mockState?: State }
// Always read through the global (no local alias) so a reset from any bundle is seen by all of them.
export const st = () => (g.__mockState ??= initState())
export const resetMockState = () => { g.__mockState = initState() }

export const pushNotice = (n: NewNotice) => { st().notices.push({ id: `n${++st().seq}`, userId: n.userId, kind: 'system', text: n.text, href: n.href, read: false, createdAt: new Date(n.now).toISOString() }) }

// Copy at the repo boundary so callers can never mutate stored state.
export const cp = <T>(x: T): T => structuredClone(x)
export const pageOf = <T>(all: T[], p: PageArgs): Rows<T> => ({ rows: all.slice((p.page - 1) * p.pageSize, p.page * p.pageSize).map(cp), total: all.length })

// Services check that a row exists before writing it, so a miss here is a bug.
export const must = <T>(row: T | undefined, what: string): T => {
  if (!row) throw new Error(`Mock repo: no ${what}`)
  return row
}
export const storyRow = (id: string) => st().stories.find((s) => s.id === id)

export const dayKey = (storyId: string, day: string) => `${storyId}|${day}`
export const splitDayKey = (k: string) => { const i = k.lastIndexOf('|'); return { storyId: k.slice(0, i), day: k.slice(i + 1) } }

export const reviewsOf = (storyId: string) => st().reviews.filter((r) => r.storyId === storyId)
// Same aggregate as the Postgres repo: sum / count as a double, 0 without reviews.
export const recount = (storyId: string) => {
  const s = must(storyRow(storyId), `story ${storyId}`)
  const list = reviewsOf(storyId)
  s.ratingCount = list.length
  s.rating = list.length ? list.reduce((n, r) => n + r.stars, 0) / list.length : 0
}
