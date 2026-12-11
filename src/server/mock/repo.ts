import type { AdminUser } from '@/lib/api/types'
import type { ChapterBody, ChapterRow, CommentRow, ProgressRow, ReportRow, Repo, StoryRow } from '@/server/repo'
import { mockNotifications } from './notifications'
import { PAGE_IMAGES, resolveUploadKey } from './keys'
import { chapterTitle, mockDb, type MockComment, MOCK_USER_ID, TXT } from './data'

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
    // Shallow copies are enough: services replace rows wholesale and never mutate nested values.
    stories: mockDb.stories.map((s) => ({ ...s })),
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

function seedChapters(story: StoryRow): ChapterRow[] {
  const end = Date.parse(story.updatedAt)
  const step = (end - Date.parse(story.createdAt)) / Math.max(story.chapterCount, 1)
  return Array.from({ length: story.chapterCount }, (_, i) => {
    const n = i + 1
    const at = new Date(end - (story.chapterCount - n) * step).toISOString()
    // Audio stories narrate chapters whose n % 3 is not 1 (gaps exercise prev/next skipping; e2e opens ch 305).
    // Stories under 3 chapters are narrated throughout so a short audio story is never silent.
    const audio = story.hasAudio && (story.chapterCount < 3 || n % 3 !== 1) ? { n, ...SAMPLE_AUDIO, narrator: story.author.name } : null
    return { id: `${story.id}:${n}`, storyId: story.id, n, title: chapterTitle(n), status: 'published' as const, updatedAt: at, publishedAt: at, audio }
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
const replaceById = <T extends { id: string }>(list: T[], row: T) => {
  const i = list.findIndex((x) => x.id === row.id)
  if (i >= 0) list[i] = row
}
const likeKey = (c: string, u: string) => `${c}|${u}`
// Uploaded keys are resolved when stored, so every reader of the row sees a URL that renders.
const withCover = (row: StoryRow): StoryRow => ({ ...row, coverUrl: resolveUploadKey('cover', row.coverUrl) })
const withKeysResolved = (row: ChapterRow): ChapterRow => ({
  ...row,
  pageKeys: row.pageKeys?.map((k) => resolveUploadKey('page', k)),
  audio: row.audio && { ...row.audio, url: resolveUploadKey('audio', row.audio.url) },
})
const sorted = (list: ChapterRow[]) => list.sort((a, b) => a.n - b.n)

export const mockRepo: Repo = {
  async listStories() { return cp(st().stories) },
  async findStoryBySlug(slug) { return cp(st().stories.find((s) => s.slug === slug) ?? null) },
  async findStoryById(id) { return cp(st().stories.find((s) => s.id === id) ?? null) },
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

  async listChapters(storyId) { return cp(chaptersOf(storyId)) },
  async findChapter(storyId, n) { return cp(chaptersOf(storyId).find((c) => c.n === n) ?? null) },
  async findChapterById(id) {
    const storyId = id.slice(0, id.lastIndexOf(':'))
    return cp(chaptersOf(storyId).find((c) => c.id === id) ?? null)
  },
  async insertChapter(row) { const l = chaptersOf(row.storyId); l.push(withKeysResolved(cp(row))); sorted(l) },
  async saveChapter(row) { const l = chaptersOf(row.storyId); replaceById(l, withKeysResolved(cp(row))); sorted(l) },
  async getChapterBody(story, ch): Promise<ChapterBody> {
    if (story.type === 'text') return { paragraphs: ch.paragraphs ?? Array.from({ length: 6 }, (_, i) => TXT[(ch.n + i) % TXT.length]) }
    if (ch.pageKeys) return { pages: ch.pageKeys.map((url) => ({ url, width: 360, height: 480 })) }
    return { pages: Array.from({ length: PAGES_PER_CHAPTER }, (_, i) => ({ url: PAGE_IMAGES[(ch.n * PAGES_PER_CHAPTER + i) % PAGE_IMAGES.length], width: 360, height: 480 })) }
  },

  async listComments(storyId) { return cp(st().comments.filter((c) => c.storyId === storyId)) },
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

  async listNotifications() { return cp(mockNotifications) },

  async findUser(id) { return cp(st().users.find((u) => u.id === id) ?? null) },
  async listUsers() { return cp(st().users) },
  async saveUser(row) { replaceById(st().users, cp(row)) },
}
