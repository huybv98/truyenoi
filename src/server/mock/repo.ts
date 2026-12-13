import type { AdminUser, AuthorRef, Notification, SortKey } from '@/lib/api/types'
import { MIN_RATINGS } from '@/lib/story-query'
import { norm } from '@/lib/text'
import { vnDay } from '@/lib/vn-day'
import type { ApplicationRow, ChapterBody, ChapterRow, CommentRow, NewNotice, PageArgs, PageRef, ProgressRow, ReportRow, Repo, ReviewReportRow, ReviewRow, Rows, StoryRow, StoryViewer } from '@/server/repo'
import { AppError } from '@/lib/errors'
import { mockNotifications } from './notifications'
import { PAGE_IMAGES, resolveUploadKey } from './keys'
import { chapterTitle, mockDb, type MockComment, MOCK_USER_ID, TXT } from './data'
import { storyBytes } from './usage'

const PAGES_PER_CHAPTER = 8
const DEFAULT_COVER = '/mock/img/c-peaks-0.svg'
const SAMPLE_AUDIO = { url: '/mock/audio/sample.wav', durationSec: 60, sizeBytes: 480044 }

interface State {
  stories: StoryRow[]
  chapters: Map<string, ChapterRow[]> // built lazily per story
  comments: CommentRow[]
  likes: Set<string> // `${commentId}|${userId}`
  reports: ReportRow[]
  reviews: ReviewRow[]
  reviewReports: ReviewReportRow[]
  dailyViews: Map<string, number> // `${storyId}|${day}`
  users: AdminUser[]
  applications: ApplicationRow[]
  follows: Map<string, Set<string>>
  progress: Map<string, ProgressRow> // `${userId}|${storyId}`
  notificationReads: Map<string, Set<string>> // userId -> ids read; the seed rows themselves are shared and never mutated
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
    if (p.read !== null || p.listen !== null) progress.set(`${MOCK_USER_ID}|${s.id}`, { read: p.read, listen: p.listen, listenPositionSec: p.listen === null ? null : 0, lastReadAt: p.lastReadAt })
  }
  return {
    // Shallow copies are enough: writes assign fields or replace rows, never mutate nested values.
    // A seeded cover is already a URL, so it doubles as the key the edit form sends back.
    stories: mockDb.stories.map((s) => ({ ...s, coverKey: s.coverUrl })),
    chapters: new Map(),
    comments,
    likes: new Set(),
    reports: [],
    reviews: mockDb.reviews.map((r) => cp(r)),
    reviewReports: [],
    dailyViews: new Map(mockDb.dailyViews.map((r) => [dayKey(r.storyId, vnDay(new Date(), r.daysAgo)), r.views])),
    users: mockDb.users.map((u) => ({ ...u })),
    applications: mockDb.authorApplications.map((a) => ({ ...a })),
    follows: new Map([[MOCK_USER_ID, new Set(mockDb.followed)]]),
    progress,
    notificationReads: new Map(),
    notices: [],
    seq: 1000,
  }
}

// Kept on globalThis because Next bundles route handlers and pages separately; module-level state would diverge between them.
const g = globalThis as { __mockState?: State }
// Always read through the global (no local alias) so a reset from any bundle is seen by all of them.
const st = () => (g.__mockState ??= initState())
export const resetMockState = () => { g.__mockState = initState() }

const readsOf = (userId: string): Set<string> => {
  const reads = st().notificationReads
  if (!reads.has(userId)) reads.set(userId, new Set())
  return reads.get(userId)!
}
const ownNotices = (userId: string): Notification[] => st().notices.filter((n) => n.userId === userId).map(({ id, kind, text, href, read, createdAt }) => ({ id, kind, text, href, read, createdAt }))
const noticesOf = (userId: string) => [...mockNotifications, ...ownNotices(userId)].map((n) => ({ ...n, read: n.read || readsOf(userId).has(n.id) }))
const pushNotice = (n: NewNotice) => { st().notices.push({ id: `n${++st().seq}`, userId: n.userId, kind: 'system', text: n.text, href: n.href, read: false, createdAt: new Date(n.now).toISOString() }) }

export function seedChapters(story: StoryRow): ChapterRow[] {
  const end = Date.parse(story.updatedAt)
  const step = (end - Date.parse(story.createdAt)) / Math.max(story.chapterCount, 1)
  return Array.from({ length: story.chapterCount }, (_, i) => {
    const n = i + 1
    const at = new Date(end - (story.chapterCount - n) * step).toISOString()
    // Audio stories narrate chapters whose n % 3 is not 1 (gaps exercise prev/next skipping; e2e opens ch 305).
    // Stories under 3 chapters are narrated throughout so a short audio story is never silent.
    const audio = story.hasAudio && (story.chapterCount < 3 || n % 3 !== 1) ? { n, ...SAMPLE_AUDIO, narrator: story.author.name } : null
    return { id: `${story.id}:${n}`, storyId: story.id, n, title: chapterTitle(n), status: 'published' as const, updatedAt: at, publishedAt: at, audio, audioKey: audio?.url ?? null }
  })
}

function chaptersOf(storyId: string): ChapterRow[] {
  let list = st().chapters.get(storyId)
  if (!list) {
    const story = st().stories.find((s) => s.id === storyId)
    list = story ? seedChapters(story) : []
    st().chapters.set(storyId, list)
  }
  return list
}

// Copy at the repo boundary so callers can never mutate stored state.
const cp = <T>(x: T): T => structuredClone(x)
const pageOf = <T>(all: T[], p: PageArgs): Rows<T> => ({ rows: all.slice((p.page - 1) * p.pageSize, p.page * p.pageSize).map(cp), total: all.length })
// Stories with nothing published yet, or not approved, stay visible only in the author area.
const isApproved = (storyId: string) => storyRow(storyId)?.moderation === 'approved'
const listed = () => st().stories.filter((s) => s.chapterCount > 0 && s.moderation === 'approved')
// Owners and admins also see a story that is not approved; undefined means no viewer check at all.
const canSee = (s: StoryRow, v: StoryViewer | null | undefined) => v === undefined || s.moderation === 'approved' || v?.role === 'admin' || (!!v && s.ownerId === v.id)
const published = (storyId: string) => chaptersOf(storyId).filter((c) => c.status === 'published')
// Highest published n, not the count: chapter numbers may have gaps, and progress/comments validate against this.
const maxPublishedN = (storyId: string) => Math.max(0, ...published(storyId).map((x) => x.n))
const SORTS: Record<SortKey, (a: StoryRow, b: StoryRow) => number> = {
  updated: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  views: (a, b) => b.views - a.views,
  rating: (a, b) => Number(b.ratingCount >= MIN_RATINGS) - Number(a.ratingCount >= MIN_RATINGS) || b.rating - a.rating || b.views - a.views,
}
const replaceById = <T extends { id: string }>(list: T[], row: T) => {
  const i = list.findIndex((x) => x.id === row.id)
  if (i >= 0) list[i] = row
}
// Services check that a row exists before writing it, so a miss here is a bug.
const must = <T>(row: T | undefined, what: string): T => {
  if (!row) throw new Error(`Mock repo: no ${what}`)
  return row
}
const storyRow = (id: string) => st().stories.find((s) => s.id === id)
const chapterRow = (id: string) => chaptersOf(id.slice(0, id.lastIndexOf(':'))).find((c) => c.id === id)
const likeKey = (c: string, u: string) => `${c}|${u}`
const dayKey = (storyId: string, day: string) => `${storyId}|${day}`
const splitDayKey = (k: string) => { const i = k.lastIndexOf('|'); return { storyId: k.slice(0, i), day: k.slice(i + 1) } }
// Reads per story on days >= since; YYYY-MM-DD strings compare like dates.
const readsSince = (since: string) => {
  const out = new Map<string, number>()
  for (const [k, n] of st().dailyViews) {
    const { storyId, day } = splitDayKey(k)
    if (day >= since) out.set(storyId, (out.get(storyId) ?? 0) + n)
  }
  return out
}
const genresOf = (slugs: string[]) => cp(mockDb.genres.filter((g) => slugs.includes(g.slug)))
// Uploaded keys are resolved when stored, so every reader of the row sees a URL that renders; the URL doubles as the key.
const coverOf = (key: string | null) => {
  const coverUrl = resolveUploadKey('cover', key ?? DEFAULT_COVER)
  return { coverUrl, coverKey: coverUrl }
}
const resolvePages = (pages?: PageRef[]) => pages?.map((p) => ({ ...p, key: resolveUploadKey('page', p.key) }))
const sorted = (list: ChapterRow[]) => list.sort((a, b) => a.n - b.n)
const reviewsOf = (storyId: string) => st().reviews.filter((r) => r.storyId === storyId)
// Same aggregate as the Postgres repo: sum / count as a double, 0 without reviews.
const recount = (storyId: string) => {
  const s = must(storyRow(storyId), `story ${storyId}`)
  const list = reviewsOf(storyId)
  s.ratingCount = list.length
  s.rating = list.length ? list.reduce((n, r) => n + r.stars, 0) / list.length : 0
}
const hasPublishedAudio = (storyId: string) => published(storyId).some((c) => c.audio)

export const mockRepo: Repo = {
  async queryStories(f, sort, p, since) {
    const reads = since === undefined ? null : readsSince(since)
    const of = (s: StoryRow) => reads?.get(s.id) ?? 0
    const nq = f.q ? norm(f.q) : ''
    const na = f.author ? norm(f.author) : ''
    const all = listed()
      .filter((s) =>
        (!nq || norm(s.title).includes(nq) || norm(s.author.name).includes(nq)) &&
        (!f.type || (f.type === 'audio' ? s.hasAudio : s.type === f.type)) &&
        (!f.status || s.status === f.status) &&
        (!f.genres?.length || f.genres.every((g) => s.genres.some((x) => x.slug === g))) &&
        (f.minChapters === undefined || s.chapterCount >= f.minChapters) &&
        (f.maxChapters === undefined || s.chapterCount <= f.maxChapters) &&
        (!na || s.author.id === f.author || norm(s.author.name) === na) &&
        (f.translated === undefined || s.translated === f.translated) &&
        (f.editorPick === undefined || s.editorPick === f.editorPick))
      .sort(reads ? (a, b) => of(b) - of(a) || b.views - a.views : SORTS[sort])
    const page = pageOf(all, p)
    return reads ? { ...page, rows: page.rows.map((s) => ({ ...s, periodViews: of(s) })) } : page
  },
  // Same author first, then shared genres (more overlap first), then views.
  async relatedStories(storyId, limit) {
    const me = st().stories.find((s) => s.id === storyId)
    if (!me) return []
    const overlap = (s: StoryRow) => s.genres.filter((g) => me.genres.some((x) => x.slug === g.slug)).length
    return listed()
      .filter((s) => s.id !== me.id && (s.author.id === me.author.id || overlap(s) > 0))
      .sort((a, b) => Number(b.author.id === me.author.id) - Number(a.author.id === me.author.id) || overlap(b) - overlap(a) || b.views - a.views)
      .slice(0, limit)
      .map(cp)
  },
  async searchAuthors(nq, limit) {
    const seen = new Map<string, AuthorRef>()
    for (const s of listed()) if (norm(s.author.name).includes(nq)) seen.set(s.author.id, s.author)
    return cp([...seen.values()].slice(0, limit))
  },
  async findStoryBySlug(slug, v) { return cp(st().stories.find((s) => s.slug === slug && canSee(s, v)) ?? null) },
  async findStoryById(id) { return cp(st().stories.find((s) => s.id === id) ?? null) },
  async findStoriesByIds(ids) { const want = new Set(ids); return st().stories.filter((s) => want.has(s.id)).map(cp) },
  async listStoriesByOwner(ownerId) { return st().stories.filter((s) => s.ownerId === ownerId).map(cp) },
  // A story is a duplicate when an older story has the same normalized title and type.
  async duplicatePairs() {
    const first = new Map<string, StoryRow>()
    const out: { story: StoryRow; original: StoryRow }[] = []
    for (const s of [...st().stories].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))) {
      const key = `${s.type}|${norm(s.title)}`
      const original = first.get(key)
      if (original) out.push({ story: cp(s), original: cp(original) })
      else first.set(key, s)
    }
    return out
  },
  async insertStory(input) {
    const { now, genres, coverKey, ...rest } = cp(input)
    const id = `s${++st().seq}`
    st().stories.push({
      ...rest, id, ...coverOf(coverKey), bannerUrl: null, genres: genresOf(genres), chapterCount: 0, views: 0, rating: 0, ratingCount: 0, followers: 0,
      hasAudio: false, editorPick: false, createdAt: now, updatedAt: now, commentCount: 0, moderationNote: null,
    })
    return id
  },
  async updateStory(id, patch) {
    const s = must(storyRow(id), `story ${id}`)
    const p = cp(patch)
    replaceById(st().stories, {
      ...s, title: p.title ?? s.title, type: p.type ?? s.type, status: p.status ?? s.status, translated: p.translated ?? s.translated,
      description: p.description ?? s.description, summary: p.summary ?? s.summary,
      moderation: p.moderation ?? s.moderation, moderationNote: p.moderationNote === undefined ? s.moderationNote : p.moderationNote,
      ...(p.genres && { genres: genresOf(p.genres) }), ...(p.coverKey !== undefined && coverOf(p.coverKey)),
    })
  },
  async deleteStory(id) {
    st().stories = st().stories.filter((s) => s.id !== id)
    st().chapters.delete(id)
    const gone = new Set(st().comments.filter((c) => c.storyId === id).map((c) => c.id))
    st().comments = st().comments.filter((c) => c.storyId !== id)
    // Drop rows that point at the deleted story or its comments so nothing dangles.
    st().reports = st().reports.filter((r) => !gone.has(r.commentId))
    for (const l of [...st().likes]) if (gone.has(l.slice(0, l.indexOf('|')))) st().likes.delete(l)
    const goneReviews = new Set(st().reviews.filter((r) => r.storyId === id).map((r) => r.id))
    st().reviews = st().reviews.filter((r) => r.storyId !== id)
    st().reviewReports = st().reviewReports.filter((r) => !goneReviews.has(r.reviewId))
    for (const set of st().follows.values()) set.delete(id)
    for (const k of [...st().progress.keys()]) if (k.endsWith(`|${id}`)) st().progress.delete(k)
    for (const k of [...st().dailyViews.keys()]) if (splitDayKey(k).storyId === id) st().dailyViews.delete(k)
  },
  // shortcut: merge only moves daily reads and removes the duplicate; moving its followers and comments waits for the real backend.
  async mergeStory(id, intoId) {
    for (const [k, n] of st().dailyViews) {
      const { storyId, day } = splitDayKey(k)
      if (storyId === id) st().dailyViews.set(dayKey(intoId, day), (st().dailyViews.get(dayKey(intoId, day)) ?? 0) + n)
    }
    await mockRepo.deleteStory(id)
  },
  async queryModeration(o) {
    return pageOf(st().stories.filter((s) => s.moderation === o.moderation).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)), o)
  },
  async decideStory(id, d) {
    const s = storyRow(id)
    if (s?.moderation !== 'pending') return false
    s.moderation = d.moderation
    s.moderationNote = d.note
    if (d.notice) pushNotice(d.notice)
    return true
  },
  async incrementViews(storyId, day) {
    const s = must(storyRow(storyId), `story ${storyId}`)
    s.views += 1
    st().dailyViews.set(dayKey(storyId, day), (st().dailyViews.get(dayKey(storyId, day)) ?? 0) + 1)
  },
  async deleteDailyViews(before) {
    for (const k of [...st().dailyViews.keys()]) if (splitDayKey(k).day < before) st().dailyViews.delete(k)
  },
  async listGenres() { return cp(mockDb.genres) },

  async listChapterPage(storyId, o) {
    const q = o.q
    // Digits-only query matches the chapter number prefix, anything else matches the title.
    const found = q ? published(storyId).filter((c) => (/^\d+$/.test(q) ? String(c.n).startsWith(q) : norm(c.title).includes(norm(q)))) : published(storyId)
    if (o.sort === 'desc') found.reverse()
    return pageOf(found, o)
  },
  async listAuthorChapterPage(storyId, o) {
    const all = chaptersOf(storyId).filter((c) => !o.status || c.status === o.status)
    all.sort((a, b) => Number(b.status === 'draft') - Number(a.status === 'draft') || b.n - a.n)
    return pageOf(all, o)
  },
  async latestChapters(storyId, limit) { return published(storyId).reverse().slice(0, limit).map(cp) },
  async chapterNeighbours(storyId, n, audioOnly) {
    const ns = published(storyId).filter((c) => !audioOnly || c.audio).map((c) => c.n)
    return { prevN: ns.filter((x) => x < n).at(-1) ?? null, nextN: ns.find((x) => x > n) ?? null }
  },
  async findChapter(storyId, n) { return cp(chaptersOf(storyId).find((c) => c.n === n) ?? null) },
  async findChapterById(id) { return cp(chapterRow(id) ?? null) },
  async insertChapter(input) {
    const { now, pages, ...rest } = cp(input)
    const row: ChapterRow = {
      id: `${input.storyId}:new${++st().seq}`, ...rest, status: 'draft', updatedAt: now, publishedAt: null, audio: null, audioKey: null,
      ...(pages && { pages: resolvePages(pages) }),
    }
    const list = chaptersOf(input.storyId)
    list.push(row)
    sorted(list)
    return cp(row)
  },
  async updateChapter(id, patch) {
    const c = must(chapterRow(id), `chapter ${id}`)
    const p = cp(patch)
    const n = p.n ?? c.n
    // Audio carries its chapter number, so it moves with the chapter.
    const next: ChapterRow = {
      ...c, n, title: p.title ?? c.title, paragraphs: p.paragraphs ?? c.paragraphs, pages: resolvePages(p.pages) ?? c.pages,
      audio: c.audio && { ...c.audio, n }, updatedAt: p.now,
    }
    const list = chaptersOf(c.storyId)
    replaceById(list, next)
    sorted(list)
    // Renumbering a published chapter can move the story's highest published n.
    if (p.n !== undefined && next.status === 'published') must(storyRow(c.storyId), `story ${c.storyId}`).chapterCount = maxPublishedN(c.storyId)
    return cp(next)
  },
  async publishChapter(id, now) {
    const c = must(chapterRow(id), `chapter ${id}`)
    c.status = 'published'
    c.publishedAt = now
    c.updatedAt = now
    const s = must(storyRow(c.storyId), `story ${c.storyId}`)
    s.chapterCount = maxPublishedN(s.id)
    s.updatedAt = now
    s.hasAudio = hasPublishedAudio(s.id)
    return cp(c)
  },
  async setChapterAudio(id, input, now) {
    const c = must(chapterRow(id), `chapter ${id}`)
    c.audio = input && { n: c.n, url: resolveUploadKey('audio', input.key), durationSec: input.durationSec, sizeBytes: input.sizeBytes, narrator: input.narrator }
    c.audioKey = c.audio?.url ?? null
    c.updatedAt = now
    must(storyRow(c.storyId), `story ${c.storyId}`).hasAudio = hasPublishedAudio(c.storyId)
    return cp(c)
  },
  async getChapterBody(story, ch): Promise<ChapterBody> {
    if (story.type === 'text') return { paragraphs: ch.paragraphs ?? Array.from({ length: 6 }, (_, i) => TXT[(ch.n + i) % TXT.length]) }
    // Mock keys are resolved to URLs when stored.
    if (ch.pages) return { pages: ch.pages.map(({ key, width, height }) => ({ url: key, width, height })) }
    return { pages: Array.from({ length: PAGES_PER_CHAPTER }, (_, i) => ({ url: PAGE_IMAGES[(ch.n * PAGES_PER_CHAPTER + i) % PAGE_IMAGES.length], width: 360, height: 480 })) }
  },

  async listCommentPage(storyId, o) {
    const rows = st().comments.filter((c) => c.storyId === storyId)
    const roots = rows
      .filter((c) => c.parentId === null && (o.chapterN === undefined || c.chapterN === o.chapterN))
      .sort(o.sort === 'top' ? (a, b) => b.likes - a.likes : (a, b) => b.createdAt.localeCompare(a.createdAt))
    const page = pageOf(roots, o)
    const ids = new Set(page.rows.map((r) => r.id))
    const replies = rows.filter((c) => c.parentId !== null && ids.has(c.parentId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const viewer = o.viewerId
    const likedIds = viewer ? [...page.rows, ...replies].filter((c) => st().likes.has(likeKey(c.id, viewer))).map((c) => c.id) : []
    return { roots: page.rows, replies: replies.map(cp), likedIds, total: page.total }
  },
  async countComments(storyId, n) { return st().comments.filter((c) => c.storyId === storyId && c.chapterN === n).length },
  async listRecentComments(limit) {
    return st().comments.filter((c) => c.parentId === null && isApproved(c.storyId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit).map(cp)
  },
  async findComment(id) { return cp(st().comments.find((c) => c.id === id) ?? null) },
  async insertComment(input) {
    const row: CommentRow = { ...cp(input), id: `c${++st().seq}`, likes: 0 }
    st().comments.push(row)
    must(storyRow(row.storyId), `story ${row.storyId}`).commentCount += 1
    return cp(row)
  },
  async setLike(commentId, u, on) {
    const c = must(st().comments.find((x) => x.id === commentId), `comment ${commentId}`)
    const k = likeKey(commentId, u)
    if (st().likes.has(k) !== on) {
      if (on) st().likes.add(k); else st().likes.delete(k)
      c.likes += on ? 1 : -1
    }
    return c.likes
  },

  async insertReport(row) { st().reports.push(cp(row)) },

  // Stable sort: equal times keep insertion order (seeded times never tie within a story).
  async listReviewPage(storyId, p) { return pageOf(reviewsOf(storyId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), p) },
  async findReview(storyId, userId) { return cp(st().reviews.find((r) => r.storyId === storyId && r.user.id === userId) ?? null) },
  async findReviewById(id) { return cp(st().reviews.find((r) => r.id === id) ?? null) },
  async saveReview(input) {
    const old = st().reviews.find((r) => r.storyId === input.storyId && r.user.id === input.user.id)
    const row: ReviewRow = old
      ? { ...old, stars: input.stars, body: input.body, updatedAt: input.now }
      : { id: `r${++st().seq}`, storyId: input.storyId, user: cp(input.user), stars: input.stars, body: input.body, createdAt: input.now, updatedAt: input.now }
    if (old) replaceById(st().reviews, row); else st().reviews.push(row)
    recount(input.storyId)
    return cp(row)
  },
  async deleteReview(storyId, userId) {
    const before = st().reviews.length
    st().reviews = st().reviews.filter((r) => !(r.storyId === storyId && r.user.id === userId))
    if (st().reviews.length !== before) recount(storyId)
  },
  async insertReviewReport(row) {
    if (!st().reviewReports.some((r) => r.reviewId === row.reviewId && r.userId === row.userId)) st().reviewReports.push(cp(row))
  },

  async isFollowing(u, s) { return st().follows.get(u)?.has(s) ?? false },
  async setFollowing(u, storyId, on) {
    const set = st().follows.get(u) ?? new Set<string>()
    if (set.has(storyId) === on) return
    if (on) set.add(storyId); else set.delete(storyId)
    st().follows.set(u, set)
    const s = storyRow(storyId)
    if (s) s.followers = Math.max(0, s.followers + (on ? 1 : -1))
  },
  async listFollowing(u) { return [...(st().follows.get(u) ?? [])] },
  async getProgress(u, s) { return cp(st().progress.get(`${u}|${s}`) ?? null) },
  async setProgress(u, s, row) { st().progress.set(`${u}|${s}`, cp(row)) },
  async listProgress(u) {
    return [...st().progress].filter(([k]) => k.startsWith(`${u}|`)).map(([k, progress]) => ({ storyId: k.slice(u.length + 1), progress: cp(progress) }))
  },

  // The seed list is shared by every user; read state is kept per user.
  async listNotificationPage(userId, p) { return pageOf(noticesOf(userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), p) },
  async countUnreadNotifications(userId) { return noticesOf(userId).filter((n) => !n.read).length },
  async markNotificationRead(userId, id) {
    if (!noticesOf(userId).some((n) => n.id === id)) return false
    readsOf(userId).add(id)
    return true
  },
  async markAllNotificationsRead(userId) { for (const n of noticesOf(userId)) readsOf(userId).add(n.id) },
  async markChapterNotificationsRead(userId, slug, upToN) {
    for (const n of mockNotifications) {
      const m = n.kind === 'new_chapter' ? /^\/truyen\/([^/]+)\/chuong\/(\d+)$/.exec(n.href) : null
      if (m && m[1] === slug && Number(m[2]) <= upToN) readsOf(userId).add(n.id)
    }
  },
  // Only decision notices are added at runtime; the seed rows stay.
  async deleteNotifications(before) { st().notices = st().notices.filter((n) => n.createdAt >= before) },

  // Mock mode never throttles (rateLimit returns before reaching here), so there is nothing to count or clean.
  async hitRateLimit() { return 0 },
  async deleteRateLimits() {},

  async findLatestApplication(userId) {
    return cp(st().applications.filter((a) => a.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null)
  },
  async findApplication(id) { return cp(st().applications.find((a) => a.id === id) ?? null) },
  async insertApplication(a) {
    if (st().applications.some((x) => x.userId === a.userId && x.status === 'pending')) throw new AppError('CONFLICT', 409, 'Bạn đã có một đơn đang chờ duyệt')
    const row: ApplicationRow = {
      id: `a${++st().seq}`, userId: a.userId, penName: a.penName, intro: a.intro, sampleUrl: a.sampleUrl, status: 'pending', note: null,
      createdAt: new Date(a.now).toISOString(), decidedAt: null, decidedBy: null,
    }
    st().applications.push(row)
    return cp(row)
  },
  async queryApplications(o) {
    const users = new Map(st().users.map((u) => [u.id, u]))
    const all = st().applications
      .filter((a) => (!o.status || a.status === o.status) && users.has(a.userId))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((a) => ({ ...a, user: { name: users.get(a.userId)!.name, email: users.get(a.userId)!.email } }))
    return pageOf(all, o)
  },
  async decideApplication(id, d) {
    const a = st().applications.find((x) => x.id === id)
    if (a?.status !== 'pending') return false
    Object.assign(a, { status: d.status, note: d.note, decidedAt: new Date(d.now).toISOString(), decidedBy: d.by })
    const u = st().users.find((x) => x.id === a.userId)
    if (d.status === 'approved' && u && u.role !== 'admin') u.role = 'author'
    pushNotice(d.notice)
    return true
  },

  async findUser(id) { return cp(st().users.find((u) => u.id === id) ?? null) },
  async findUserByEmail(email) { return cp(st().users.find((u) => u.email === email) ?? null) },
  async queryUsers(o) {
    const nq = o.nq
    return pageOf(st().users.filter((u) => (!nq || norm(u.name).includes(nq) || norm(u.email).includes(nq)) && (!o.role || u.role === o.role)), o)
  },
  async updateUser(id, patch) {
    const u = st().users.find((x) => x.id === id)
    if (!u) return null
    // Spread field by field: Object.fromEntries would widen the patch to `any`.
    const next: AdminUser = {
      ...u,
      ...(patch.role !== undefined && { role: patch.role }),
      ...(patch.imageQuotaBytes !== undefined && { imageQuotaBytes: patch.imageQuotaBytes }),
      ...(patch.audioQuotaBytes !== undefined && { audioQuotaBytes: patch.audioQuotaBytes }),
    }
    replaceById(st().users, next)
    return cp(next)
  },

  async adminCounts() {
    const stories = st().stories
    // Every chapter row counts, drafts included.
    const chapters = stories.reduce((n, s) => n + chaptersOf(s.id).length, 0)
    return { users: st().users.length, stories: stories.length, chapters, authors: new Set(stories.map((s) => s.author.id)).size }
  },
  // shortcut: sizes are estimates (no file store in mock mode); real numbers come from the uploads table.
  async storageUsed(ownerId) {
    let image = 0
    let audio = 0
    for (const s of st().stories) {
      if (ownerId !== undefined && s.ownerId !== ownerId) continue
      const b = storyBytes(s, chaptersOf(s.id))
      image += b.image
      audio += b.audio
    }
    return { image, audio }
  },
  async dbSizeBytes() { return 120_000_000 },
  // Mock figures stay below every alert threshold, so there is nothing to report.
  async listAlerts() { return [] },
  async raiseAlert() { return false },
  async clearAlert() {},

  // Mock mode has no file store, so there is nothing to track or clean.
  async insertUpload() {},
  async findUploads() { return [] },
  async confirmUploadSize() {},
  async markUploads() {},
  async listCleanup() { return [] },
  async deleteUploads() { return [] },
  async insertOrphans() {},
}
