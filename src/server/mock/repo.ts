import type { AdminUser, AuthorRef, SortKey } from '@/lib/api/types'
import { norm } from '@/lib/text'
import type { ChapterBody, ChapterRow, CommentRow, PageArgs, ProgressRow, ReportRow, Repo, Rows, StoryRow } from '@/server/repo'
import { mockNotifications } from './notifications'
import { PAGE_IMAGES, resolveUploadKey } from './keys'
import { chapterTitle, mockDb, type MockComment, MOCK_USER_ID, TXT } from './data'
import { storyBytes } from './usage'

const PAGES_PER_CHAPTER = 8
const SAMPLE_AUDIO = { url: '/mock/audio/sample.wav', durationSec: 60, sizeBytes: 480044 }

interface State {
  stories: StoryRow[]
  chapters: Map<string, ChapterRow[]> // built lazily per story
  comments: CommentRow[]
  likes: Set<string> // `${commentId}|${userId}`
  reports: ReportRow[]
  users: AdminUser[]
  follows: Map<string, Set<string>>
  progress: Map<string, ProgressRow> // `${userId}|${storyId}`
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
    // Shallow copies are enough: rows are replaced wholesale and nested values are never mutated.
    // A seeded cover is already a URL, so it doubles as the key the edit form sends back.
    stories: mockDb.stories.map((s) => ({ ...s, coverKey: s.coverUrl })),
    chapters: new Map(),
    comments,
    likes: new Set(),
    reports: [],
    users: mockDb.users.map((u) => ({ ...u })),
    follows: new Map([[MOCK_USER_ID, new Set(mockDb.followed)]]),
    progress,
    seq: 1000,
  }
}

// Kept on globalThis because Next bundles route handlers and pages separately; module-level state would diverge between them.
const g = globalThis as { __mockState?: State }
// Always read through the global (no local alias) so a reset from any bundle is seen by all of them.
const st = () => (g.__mockState ??= initState())
export const resetMockState = () => { g.__mockState = initState() }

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
// Stories with nothing published yet stay visible only in the author area.
const listed = () => st().stories.filter((s) => s.chapterCount > 0)
const published = (storyId: string) => chaptersOf(storyId).filter((c) => c.status === 'published')
const SORTS: Record<SortKey, (a: StoryRow, b: StoryRow) => number> = {
  updated: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  views: (a, b) => b.views - a.views,
  rating: (a, b) => b.rating - a.rating || b.views - a.views,
}
const replaceById = <T extends { id: string }>(list: T[], row: T) => {
  const i = list.findIndex((x) => x.id === row.id)
  if (i >= 0) list[i] = row
}
const likeKey = (c: string, u: string) => `${c}|${u}`
// Uploaded keys are resolved when stored, so every reader of the row sees a URL that renders.
const withCover = (row: StoryRow): StoryRow => {
  const coverUrl = resolveUploadKey('cover', row.coverUrl)
  return { ...row, coverUrl, coverKey: coverUrl }
}
const withKeysResolved = (row: ChapterRow): ChapterRow => {
  const audio = row.audio && { ...row.audio, url: resolveUploadKey('audio', row.audio.url) }
  return { ...row, pages: row.pages?.map((p) => ({ ...p, key: resolveUploadKey('page', p.key) })), audio, audioKey: audio?.url ?? null }
}
const sorted = (list: ChapterRow[]) => list.sort((a, b) => a.n - b.n)

export const mockRepo: Repo = {
  async queryStories(f, sort, p) {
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
      .sort(SORTS[sort])
    return pageOf(all, p)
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
  async findStoryBySlug(slug) { return cp(st().stories.find((s) => s.slug === slug) ?? null) },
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
  async insertStory(row) { st().stories.push(withCover(cp(row))) },
  async deleteStory(id) {
    st().stories = st().stories.filter((s) => s.id !== id)
    st().chapters.delete(id)
    const gone = new Set(st().comments.filter((c) => c.storyId === id).map((c) => c.id))
    st().comments = st().comments.filter((c) => c.storyId !== id)
    // Drop rows that point at the deleted story or its comments so nothing dangles.
    st().reports = st().reports.filter((r) => !gone.has(r.commentId))
    for (const l of [...st().likes]) if (gone.has(l.slice(0, l.indexOf('|')))) st().likes.delete(l)
    for (const set of st().follows.values()) set.delete(id)
    for (const k of [...st().progress.keys()]) if (k.endsWith(`|${id}`)) st().progress.delete(k)
  },
  async saveStory(row) { replaceById(st().stories, withCover(cp(row))) },
  async listGenres() { return cp(mockDb.genres) },
  async nextId(prefix) { return `${prefix}${++st().seq}` },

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
  async findChapterById(id) {
    const storyId = id.slice(0, id.lastIndexOf(':'))
    return cp(chaptersOf(storyId).find((c) => c.id === id) ?? null)
  },
  async insertChapter(row) { const l = chaptersOf(row.storyId); l.push(withKeysResolved(cp(row))); sorted(l) },
  async saveChapter(row) { const l = chaptersOf(row.storyId); replaceById(l, withKeysResolved(cp(row))); sorted(l) },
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
    return st().comments.filter((c) => c.parentId === null).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit).map(cp)
  },
  async findComment(id) { return cp(st().comments.find((c) => c.id === id) ?? null) },
  async insertComment(row) { st().comments.push(cp(row)) },
  async saveComment(row) { replaceById(st().comments, cp(row)) },
  async hasLike(c, u) { return st().likes.has(likeKey(c, u)) },
  async setLike(c, u, on) { if (on) st().likes.add(likeKey(c, u)); else st().likes.delete(likeKey(c, u)) },

  async insertReport(row) { st().reports.push(cp(row)) },

  async isFollowing(u, s) { return st().follows.get(u)?.has(s) ?? false },
  async setFollowing(u, s, on) {
    const set = st().follows.get(u) ?? new Set<string>()
    if (on) set.add(s); else set.delete(s)
    st().follows.set(u, set)
  },
  async listFollowing(u) { return [...(st().follows.get(u) ?? [])] },
  async getProgress(u, s) { return cp(st().progress.get(`${u}|${s}`) ?? null) },
  async setProgress(u, s, row) { st().progress.set(`${u}|${s}`, cp(row)) },
  async listProgress(u) {
    return [...st().progress].filter(([k]) => k.startsWith(`${u}|`)).map(([k, progress]) => ({ storyId: k.slice(u.length + 1), progress: cp(progress) }))
  },

  // P1 notifications are a static list shared by every user.
  async listNotificationPage(userId, p) { return pageOf([...mockNotifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), p) },

  async findUser(id) { return cp(st().users.find((u) => u.id === id) ?? null) },
  async queryUsers(o) {
    const nq = o.nq
    return pageOf(st().users.filter((u) => (!nq || norm(u.name).includes(nq) || norm(u.email).includes(nq)) && (!o.role || u.role === o.role)), o)
  },
  async saveUser(row) { replaceById(st().users, cp(row)) },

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
}
