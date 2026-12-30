import type { AuthorChapter, AuthorDashboard, ChapterAudio, ChapterInput, Me, Paginated, StoryDetail, StoryInput, StorySummary, StoryType } from '@truyenoi/api/types'
import { scheduleError } from '@/lib/schedule'
import { normalizeTags } from '@truyenoi/api/tags'
import { authorLabel, authorNameError, parseAuthorLabel } from '@truyenoi/api/author-name'
import { authorRefOf, norm, slugify } from '@truyenoi/api/text'
import { AppError } from '@/server/http'
import { getRepo, isMockMode, type ChapterRow, type ChapterStatus, type PageRef, type StoryRow } from '@/server/repo'
import { deliverSoon } from './push'
import { getSavedAuthor } from './profile'
import { forbidden, invalid, notFound, nowIso, pageArgs, requireSession, requireStoryAccess, requireUser, toDetail, toPaginated, toSummary } from './shared'
import { isTakenDown } from './claims'
import { payerFor, verifyNewKeys } from './uploads'
import { authorQuotas, isDbBlocked } from './usage'

const toAuthorChapter = (c: ChapterRow): AuthorChapter => ({ id: c.id, n: c.n, title: c.title, status: c.status, updatedAt: c.updatedAt, publishedAt: c.publishedAt, scheduledAt: c.scheduledAt, audio: c.audio })

// Role comes from the session; the stored user is only the source of name and quota limits.
export async function requireAuthor(viewer: Me | null) {
  const me = requireSession(viewer)
  // Allowlist: any role added later (mod included) is denied until it is listed here.
  if (me.role !== 'author' && me.role !== 'admin') throw forbidden()
  return requireUser(me.id)
}

// Kept pages keep their stored size; new keys are verified and measured first.
async function toPages(keys: string[] | undefined, current: PageRef[], payerId: string): Promise<PageRef[] | undefined> {
  if (!keys) return undefined
  const kept = new Map(current.map((p) => [p.key, p]))
  const fresh = await verifyNewKeys('page', keys.filter((k) => !kept.has(k)), payerId, 'pageKeys')
  return keys.map((key) => kept.get(key) ?? { key, width: fresh.get(key)?.width ?? 0, height: fresh.get(key)?.height ?? 0 })
}

export async function getAuthorDashboard(viewer: Me | null): Promise<AuthorDashboard> {
  const repo = getRepo()
  const user = await requireAuthor(viewer)
  const owned = await repo.listStoriesByOwner(user.id)
  // Only the totals are needed, so ask for the smallest page.
  const count = async (storyId: string, status: 'draft' | 'published') => (await repo.listAuthorChapterPage(storyId, { status, page: 1, pageSize: 1 })).total
  let published = 0
  const stories = []
  for (const s of owned) {
    published += await count(s.id, 'published')
    stories.push({ ...toSummary(s), draftCount: await count(s.id, 'draft'), moderation: s.moderation, moderationNote: s.moderationNote })
  }
  const q = await authorQuotas(user.id)
  return { storyCount: owned.length, publishedChapters: published, totalViews: owned.reduce((n, s) => n + s.views, 0), ...q, stories }
}

function validateStory(input: Partial<StoryInput>, genreSlugs: string[], full: boolean) {
  const f: Record<string, string> = {}
  const tags = input.tags && normalizeTags(input.tags)
  if (tags && !tags.ok) f.tags = tags.message
  const authorErr = input.author && authorNameError(input.author)
  if (authorErr) f.author = authorErr
  if ((full || input.title !== undefined) && !input.title?.trim()) f.title = 'Nhập tên truyện'
  if ((full || input.genres !== undefined) && (!input.genres || input.genres.length < 1 || input.genres.length > 4 || input.genres.some((g) => !genreSlugs.includes(g)))) f.genres = 'Chọn 1–4 thể loại'
  if (Object.keys(f).length) throw invalid(f)
}

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title) || 'truyen'
  let slug = base
  for (let i = 2; await getRepo().findStoryBySlug(slug); i++) slug = `${base}-${i}`
  return slug
}

export async function createStory(viewer: Me | null, input: StoryInput): Promise<StoryDetail> {
  const repo = getRepo()
  const user = await requireAuthor(viewer)
  const genres = await repo.listGenres()
  validateStory(input, genres.map((g) => g.slug), true)
  // The new story belongs to its creator, so the creator pays for its cover.
  if (input.coverKey) await verifyNewKeys('cover', [input.coverKey], user.id, 'coverKey')
  const author = input.author ?? (await getSavedAuthor(viewer)) ?? { kind: 'person', name: user.name }
  const id = await repo.insertStory({
    slug: await uniqueSlug(input.title), title: input.title.trim(), type: input.type, status: input.status, translated: input.translated,
    description: input.description, summary: input.description, genres: input.genres, coverKey: input.coverKey,
    ownerId: user.id, author: authorRefOf(authorLabel(author)), now: nowIso(), adult: input.adult ?? false,
    // Admins publish directly; anyone else's new story waits for an admin (spec 2026-12-13-dang-ky-tac-gia-duyet-truyen).
    moderation: requireSession(viewer).role === 'admin' ? 'approved' : 'pending',
  })
  if (input.tags?.length) await repo.setStoryTags(id, tagsOf(input.tags))
  // Re-read: the repo fills defaults and turns the upload key into a displayable URL.
  return toDetail((await repo.findStoryById(id))!)
}

const SAME_TITLE_LIMIT = 5

// Two stories may share a title (spec 2026-12-30-ten-nhom-dich), so the form only warns with these before it creates one.
export async function findSameTitle(viewer: Me | null, q: { title: string; type: StoryType }): Promise<StorySummary[]> {
  await requireAuthor(viewer)
  const titleNorm = norm(q.title)
  if (!titleNorm) return []
  return (await getRepo().sameTitleStories({ titleNorm, type: q.type, viewer: requireSession(viewer), limit: SAME_TITLE_LIMIT })).map(toSummary)
}

// Uploads to a story are billed to its owner (payerFor), so the form's pre-check must show the owner's room, not an admin's.
export async function getStoryQuotas(storyId: string, viewer: Me | null): Promise<Pick<AuthorDashboard, 'image' | 'audio'>> {
  const s = await requireStoryAccess(storyId, viewer)
  return authorQuotas(payerFor(s, requireSession(viewer)))
}

export async function getAuthorStory(storyId: string, viewer: Me | null): Promise<StoryInput> {
  const s = await requireStoryAccess(storyId, viewer)
  const tags = (await getRepo().storyTags(s.id)).map((t) => t.name)
  return { title: s.title, type: s.type, translated: s.translated, genres: s.genres.map((g) => g.slug), status: s.status, description: s.description, coverKey: s.coverKey, adult: s.adult, tags, author: parseAuthorLabel(s.author.name) }
}

// Only called after validateStory accepted the list.
const tagsOf = (raw: string[]) => { const r = normalizeTags(raw); return r.ok ? r.tags : [] }

const TYPE_LOCKED = 'Truyện đã có chương nên không đổi được loại truyện'

export async function updateStory(storyId: string, viewer: Me | null, patch: Partial<StoryInput>): Promise<StoryDetail> {
  const repo = getRepo()
  const s = await requireStoryAccess(storyId, viewer)
  const genres = await repo.listGenres()
  validateStory(patch, genres.map((g) => g.slug), false)
  // Chapter bodies are stored per type (paragraphs or pages); switching type would leave every chapter, drafts included, unreadable.
  if (patch.type !== undefined && patch.type !== s.type && (await repo.listAuthorChapterPage(s.id, { page: 1, pageSize: 1 })).total > 0) {
    throw invalid({ type: TYPE_LOCKED })
  }
  if (patch.coverKey && patch.coverKey !== s.coverKey) await verifyNewKeys('cover', [patch.coverKey], payerFor(s, requireSession(viewer)), 'coverKey')
  await repo.updateStory(s.id, {
    title: patch.title?.trim(), type: patch.type, status: patch.status, translated: patch.translated,
    description: patch.description, summary: patch.description, genres: patch.genres, adult: patch.adult,
    author: patch.author && authorRefOf(authorLabel(patch.author)),
    // A null cover from the form means "unchanged", not "remove".
    coverKey: patch.coverKey ?? undefined,
    // The owner fixing a rejected story sends it back to the queue; an admin's own edit does not.
    // A takedown is not a fixable rejection: only an admin may restore it, so it keeps its state and note.
    ...(s.moderation === 'rejected' && !isTakenDown(s) && requireSession(viewer).role !== 'admin' && { moderation: 'pending' as const, moderationNote: null }),
  })
  if (patch.tags) await repo.setStoryTags(s.id, tagsOf(patch.tags))
  return toDetail((await repo.findStoryById(s.id))!)
}

export async function listAuthorChapters(storyId: string, viewer: Me | null, opts: { status?: ChapterStatus; page?: number; pageSize?: number } = {}): Promise<Paginated<AuthorChapter>> {
  await requireStoryAccess(storyId, viewer)
  const p = pageArgs(opts.page, opts.pageSize, 50, 100)
  const { rows, total } = await getRepo().listAuthorChapterPage(storyId, { status: opts.status, ...p })
  return toPaginated(rows.map(toAuthorChapter), total, p)
}

function validateChapter(story: StoryRow, input: Partial<ChapterInput>, full: boolean) {
  const f: Record<string, string> = {}
  if ((full || input.n !== undefined) && (!Number.isInteger(input.n) || input.n! < 1)) f.n = 'Số chương không hợp lệ'
  if ((full || input.title !== undefined) && !input.title?.trim()) f.title = 'Nhập tên chương'
  const body = story.type === 'text' ? input.paragraphs : input.pageKeys
  if ((full || body !== undefined) && !body?.length) f[story.type === 'text' ? 'paragraphs' : 'pageKeys'] = story.type === 'text' ? 'Nhập nội dung chương' : 'Thêm ít nhất một trang'
  // The other type's body would be stored (its keys attached and billed) but never shown.
  if (story.type === 'text' && input.pageKeys !== undefined) f.pageKeys = 'Truyện chữ không có trang ảnh'
  if (story.type === 'comic' && input.paragraphs !== undefined) f.paragraphs = 'Truyện tranh không có nội dung chữ'
  if (Object.keys(f).length) throw invalid(f)
}

const conflict = () => new AppError('CONFLICT', 409, 'Số chương đã tồn tại')

// Chapter text is stored in the database; title and number edits are tiny, so they stay allowed.
async function assertDbWritable(): Promise<void> {
  if (await isDbBlocked()) throw new AppError('UPLOAD_BLOCKED', 503, 'Bộ nhớ hệ thống sắp đầy, tạm thời chưa thể lưu nội dung chương')
}

export async function createChapter(storyId: string, viewer: Me | null, input: ChapterInput): Promise<AuthorChapter> {
  const repo = getRepo()
  const story = await requireStoryAccess(storyId, viewer)
  validateChapter(story, input, true)
  await assertDbWritable()
  if (await repo.findChapter(story.id, input.n)) throw conflict()
  const row = await repo.insertChapter({
    storyId: story.id, n: input.n, title: input.title.trim(), now: nowIso(),
    ...(story.type === 'text' ? { paragraphs: input.paragraphs } : { pages: await toPages(input.pageKeys, [], payerFor(story, requireSession(viewer))) }),
  })
  return toAuthorChapter(row)
}

async function requireChapter(chapterId: string, viewer: Me | null): Promise<{ story: StoryRow; chapter: ChapterRow }> {
  const chapter = await getRepo().findChapterById(chapterId)
  if (!chapter) throw notFound('Không tìm thấy chương')
  return { story: await requireStoryAccess(chapter.storyId, viewer), chapter }
}

async function chapterInput(story: StoryRow, chapter: ChapterRow): Promise<ChapterInput> {
  const body = await getRepo().getChapterBody(story, chapter)
  // Seeded mock comic chapters have no stored pages; their generated URLs stand in for keys.
  return story.type === 'text' ? { n: chapter.n, title: chapter.title, paragraphs: body.paragraphs } : { n: chapter.n, title: chapter.title, pageKeys: chapter.pages?.map((p) => p.key) ?? body.pages?.map((p) => p.url) }
}

export async function getAuthorChapter(chapterId: string, viewer: Me | null): Promise<ChapterInput> {
  const { story, chapter } = await requireChapter(chapterId, viewer)
  return chapterInput(story, chapter)
}

export async function updateChapter(chapterId: string, viewer: Me | null, patch: Partial<ChapterInput>): Promise<AuthorChapter> {
  const repo = getRepo()
  const { story, chapter } = await requireChapter(chapterId, viewer)
  validateChapter(story, patch, false)
  if (patch.paragraphs !== undefined || patch.pageKeys !== undefined) await assertDbWritable()
  if (patch.n !== undefined && patch.n !== chapter.n && (await repo.findChapter(story.id, patch.n))) throw conflict()
  const pages = await toPages(patch.pageKeys, chapter.pages ?? [], payerFor(story, requireSession(viewer)))
  const row = await repo.updateChapter(chapter.id, { n: patch.n, title: patch.title?.trim(), paragraphs: patch.paragraphs, pages, now: nowIso() })
  return toAuthorChapter(row)
}

export async function publishChapter(chapterId: string, viewer: Me | null): Promise<AuthorChapter> {
  const { chapter } = await requireChapter(chapterId, viewer)
  if (chapter.status === 'published') return toAuthorChapter(chapter)
  const published = await getRepo().publishChapter(chapter.id, nowIso())
  deliverSoon()
  return toAuthorChapter(published)
}

const alreadyPublished = () => new AppError('CONFLICT', 409, 'Chương đã đăng')

export async function scheduleChapter(chapterId: string, viewer: Me | null, at: string): Promise<AuthorChapter> {
  const { chapter } = await requireChapter(chapterId, viewer)
  if (chapter.status === 'published') throw alreadyPublished()
  const error = scheduleError(at, Date.now())
  if (error) throw invalid({ at: error })
  const row = await getRepo().scheduleChapter(chapter.id, new Date(at).toISOString(), nowIso())
  // The repo leaves a chapter that went live in the meantime as it is.
  if (row.status === 'published') throw alreadyPublished()
  return toAuthorChapter(row)
}

// A draft is returned as it is, so cancelling twice is not an error; a published chapter can no longer go back.
export async function unscheduleChapter(chapterId: string, viewer: Me | null): Promise<AuthorChapter> {
  const { chapter } = await requireChapter(chapterId, viewer)
  if (chapter.status === 'draft') return toAuthorChapter(chapter)
  if (chapter.status === 'published') throw alreadyPublished()
  const row = await getRepo().scheduleChapter(chapter.id, null, nowIso())
  if (row.status === 'published') throw alreadyPublished()
  return toAuthorChapter(row)
}

export async function setChapterAudio(chapterId: string, viewer: Me | null, input: { key: string; durationSec: number; sizeBytes: number }): Promise<ChapterAudio> {
  const repo = getRepo()
  const { story, chapter } = await requireChapter(chapterId, viewer)
  if (story.type !== 'text') throw invalid({ audio: 'Chỉ truyện chữ mới có audio' })
  const fresh = input.key !== chapter.audioKey ? await verifyNewKeys('audio', [input.key], payerFor(story, requireSession(viewer)), 'key') : null
  // Backend stores the measured size: just verified, or kept from when this key was first saved. Mock mode has no file to measure.
  const sizeBytes = isMockMode() ? input.sizeBytes : fresh?.get(input.key)?.sizeBytes ?? chapter.audio?.sizeBytes ?? input.sizeBytes
  // Backend: verifyNewKeys already checked the measured size, and its pending row is in storageUsed, so adding the declared
  // size again would count the file twice. Mock mode has no file or pending row, so the declared size stands in here.
  if (isMockMode() && story.ownerId) {
    const { audio } = await authorQuotas(story.ownerId)
    if (audio.usedBytes - (chapter.audio?.sizeBytes ?? 0) + input.sizeBytes > audio.limitBytes) throw new AppError('QUOTA_EXCEEDED', 413, 'Vượt hạn mức dung lượng audio')
  }
  const row = await repo.setChapterAudio(chapter.id, { key: input.key, durationSec: input.durationSec, sizeBytes, narrator: story.author.name }, nowIso())
  return row.audio!
}

export async function removeChapterAudio(chapterId: string, viewer: Me | null): Promise<void> {
  const { chapter } = await requireChapter(chapterId, viewer)
  await getRepo().setChapterAudio(chapter.id, null, nowIso())
}

// The author's own delete (spec 2026-12-19 B2): owner or admin. Files go back to the owner's quota (the repo releases them).
export async function deleteAuthorStory(storyId: string, viewer: Me | null): Promise<void> {
  const s = await requireStoryAccess(storyId, viewer)
  await getRepo().deleteStory(s.id)
}

export async function deleteAuthorChapter(chapterId: string, viewer: Me | null): Promise<void> {
  const { chapter } = await requireChapter(chapterId, viewer)
  await getRepo().deleteChapter(chapter.id)
}

// The edit page only knows the chapter id; this resolves the story it belongs to plus the data the form needs.
export interface AuthorChapterContext {
  storyId: string; storyTitle: string; type: StoryRow['type']; chapter: AuthorChapter; input: ChapterInput
}
export async function getAuthorChapterContext(chapterId: string, viewer: Me | null): Promise<AuthorChapterContext> {
  const { story, chapter } = await requireChapter(chapterId, viewer)
  return { storyId: story.id, storyTitle: story.title, type: story.type, chapter: toAuthorChapter(chapter), input: await chapterInput(story, chapter) }
}
