import type { AuthorChapter, AuthorDashboard, ChapterAudio, ChapterInput, Me, Paginated, Quota, StoryDetail, StoryInput } from '@/lib/api/types'
import { authorRefOf, slugify } from '@/lib/text'
import { AppError } from '@/server/http'
import { getRepo, type ChapterRow, type StoryRow } from '@/server/repo'
import { forbidden, invalid, notFound, nowIso, paginate, requireSession, requireStoryAccess, requireUser, toChapterItem, toSummary } from './shared'

const DEFAULT_IMAGE_LIMIT = 2 * 1024 ** 3
const DEFAULT_AUDIO_LIMIT = 1024 ** 3
const COVER_BYTES = 200_000
const PAGE_BYTES = 120_000
const DEFAULT_COVER = '/mock/img/c-peaks-0.svg'

const toAuthorChapter = (c: ChapterRow): AuthorChapter => ({ id: c.id, n: c.n, title: c.title, status: c.status, updatedAt: c.updatedAt, publishedAt: c.publishedAt, audio: c.audio })

// Role comes from the session; the stored user is only the source of name and quota limits.
async function requireAuthor(viewer: Me | null) {
  const me = requireSession(viewer)
  if (me.role === 'reader') throw forbidden()
  return requireUser(me.id)
}

async function quotas(userId: string, limits: { imageQuotaBytes: number | null; audioQuotaBytes: number | null }): Promise<{ image: Quota; audio: Quota }> {
  const repo = getRepo()
  let image = 0
  let audio = 0
  for (const s of (await repo.listStories()).filter((x) => x.ownerId === userId)) {
    image += COVER_BYTES
    for (const c of await repo.listChapters(s.id)) {
      audio += c.audio?.sizeBytes ?? 0
      if (s.type === 'comic') image += (c.pageKeys?.length ?? 8) * PAGE_BYTES
    }
  }
  return { image: { usedBytes: image, limitBytes: limits.imageQuotaBytes ?? DEFAULT_IMAGE_LIMIT }, audio: { usedBytes: audio, limitBytes: limits.audioQuotaBytes ?? DEFAULT_AUDIO_LIMIT } }
}

export async function getAuthorDashboard(viewer: Me | null): Promise<AuthorDashboard> {
  const repo = getRepo()
  const user = await requireAuthor(viewer)
  const owned = (await repo.listStories()).filter((s) => s.ownerId === user.id)
  let published = 0
  const stories = []
  for (const s of owned) {
    const chapters = await repo.listChapters(s.id)
    const draftCount = chapters.filter((c) => c.status === 'draft').length
    published += chapters.length - draftCount
    stories.push({ ...toSummary(s), draftCount })
  }
  const q = await quotas(user.id, user)
  return { storyCount: owned.length, publishedChapters: published, totalViews: owned.reduce((n, s) => n + s.views, 0), ...q, stories }
}

function validateStory(input: Partial<StoryInput>, genreSlugs: string[], full: boolean) {
  const f: Record<string, string> = {}
  if ((full || input.title !== undefined) && !input.title?.trim()) f.title = 'Nhập tên truyện'
  if ((full || input.genres !== undefined) && (!input.genres || input.genres.length < 1 || input.genres.length > 4 || input.genres.some((g) => !genreSlugs.includes(g)))) f.genres = 'Chọn 1–4 thể loại'
  if (Object.keys(f).length) throw invalid(f)
}

async function uniqueSlug(title: string): Promise<string> {
  const taken = new Set((await getRepo().listStories()).map((s) => s.slug))
  const base = slugify(title) || 'truyen'
  let slug = base
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`
  return slug
}

async function toDetail(s: StoryRow): Promise<StoryDetail> {
  const latest = (await getRepo().listChapters(s.id)).filter((c) => c.status === 'published').slice(-5).reverse()
  return { ...toSummary(s), description: s.description, bannerUrl: s.bannerUrl, commentCount: s.commentCount, latestChapters: latest.map(toChapterItem), viewer: null }
}

export async function createStory(viewer: Me | null, input: StoryInput): Promise<StoryDetail> {
  const repo = getRepo()
  const user = await requireAuthor(viewer)
  const genres = await repo.listGenres()
  validateStory(input, genres.map((g) => g.slug), true)
  const now = nowIso()
  const row: StoryRow = {
    id: await repo.nextId('s'), slug: await uniqueSlug(input.title), title: input.title.trim(), type: input.type, status: input.status,
    coverUrl: input.coverKey ?? DEFAULT_COVER, bannerUrl: null, author: authorRefOf(user.name),
    genres: genres.filter((g) => input.genres.includes(g.slug)), chapterCount: 0, views: 0, rating: 0, followers: 0, hasAudio: false,
    translated: input.translated, editorPick: false, summary: input.description, description: input.description, createdAt: now, updatedAt: now,
    commentCount: 0, ownerId: user.id,
  }
  await repo.insertStory(row)
  // Re-read: the repo may turn an upload key into a displayable URL.
  return toDetail((await repo.findStoryById(row.id)) ?? row)
}

export async function getAuthorStory(storyId: string, viewer: Me | null): Promise<StoryInput> {
  const s = await requireStoryAccess(storyId, viewer)
  return { title: s.title, type: s.type, translated: s.translated, genres: s.genres.map((g) => g.slug), status: s.status, description: s.description, coverKey: s.coverUrl }
}

export async function updateStory(storyId: string, viewer: Me | null, patch: Partial<StoryInput>): Promise<StoryDetail> {
  const repo = getRepo()
  const s = await requireStoryAccess(storyId, viewer)
  const genres = await repo.listGenres()
  validateStory(patch, genres.map((g) => g.slug), false)
  const next: StoryRow = {
    ...s,
    title: patch.title?.trim() ?? s.title, type: patch.type ?? s.type, status: patch.status ?? s.status, translated: patch.translated ?? s.translated,
    description: patch.description ?? s.description, summary: patch.description ?? s.summary,
    genres: patch.genres ? genres.filter((g) => patch.genres!.includes(g.slug)) : s.genres,
    coverUrl: patch.coverKey ?? s.coverUrl,
  }
  await repo.saveStory(next)
  return toDetail((await repo.findStoryById(next.id)) ?? next)
}

export async function listAuthorChapters(storyId: string, viewer: Me | null, opts: { status?: 'draft' | 'published'; page?: number; pageSize?: number } = {}): Promise<Paginated<AuthorChapter>> {
  await requireStoryAccess(storyId, viewer)
  const all = (await getRepo().listChapters(storyId)).filter((c) => !opts.status || c.status === opts.status)
  // Drafts first, then published newest first.
  all.sort((a, b) => Number(b.status === 'draft') - Number(a.status === 'draft') || b.n - a.n)
  const page = paginate(all, opts.page, opts.pageSize, 50, 100)
  return { ...page, items: page.items.map(toAuthorChapter) }
}

function validateChapter(story: StoryRow, input: Partial<ChapterInput>, full: boolean) {
  const f: Record<string, string> = {}
  if ((full || input.n !== undefined) && (!Number.isInteger(input.n) || input.n! < 1)) f.n = 'Số chương không hợp lệ'
  if ((full || input.title !== undefined) && !input.title?.trim()) f.title = 'Nhập tên chương'
  const body = story.type === 'text' ? input.paragraphs : input.pageKeys
  if ((full || body !== undefined) && !body?.length) f[story.type === 'text' ? 'paragraphs' : 'pageKeys'] = story.type === 'text' ? 'Nhập nội dung chương' : 'Thêm ít nhất một trang'
  if (Object.keys(f).length) throw invalid(f)
}

const conflict = () => new AppError('CONFLICT', 409, 'Số chương đã tồn tại')

export async function createChapter(storyId: string, viewer: Me | null, input: ChapterInput): Promise<AuthorChapter> {
  const repo = getRepo()
  const story = await requireStoryAccess(storyId, viewer)
  validateChapter(story, input, true)
  if (await repo.findChapter(story.id, input.n)) throw conflict()
  const row: ChapterRow = {
    id: `${story.id}:new${await repo.nextId('')}`, storyId: story.id, n: input.n, title: input.title.trim(), status: 'draft',
    updatedAt: nowIso(), publishedAt: null, audio: null,
    ...(story.type === 'text' ? { paragraphs: input.paragraphs } : { pageKeys: input.pageKeys }),
  }
  await repo.insertChapter(row)
  return toAuthorChapter(row)
}

async function requireChapter(chapterId: string, viewer: Me | null): Promise<{ story: StoryRow; chapter: ChapterRow }> {
  const chapter = await getRepo().findChapterById(chapterId)
  if (!chapter) throw notFound('Không tìm thấy chương')
  return { story: await requireStoryAccess(chapter.storyId, viewer), chapter }
}

export async function getAuthorChapter(chapterId: string, viewer: Me | null): Promise<ChapterInput> {
  const { story, chapter } = await requireChapter(chapterId, viewer)
  const body = await getRepo().getChapterBody(story, chapter)
  return story.type === 'text' ? { n: chapter.n, title: chapter.title, paragraphs: body.paragraphs } : { n: chapter.n, title: chapter.title, pageKeys: chapter.pageKeys ?? body.pages?.map((p) => p.url) }
}

export async function updateChapter(chapterId: string, viewer: Me | null, patch: Partial<ChapterInput>): Promise<AuthorChapter> {
  const repo = getRepo()
  const { story, chapter } = await requireChapter(chapterId, viewer)
  validateChapter(story, patch, false)
  if (patch.n !== undefined && patch.n !== chapter.n && (await repo.findChapter(story.id, patch.n))) throw conflict()
  const next: ChapterRow = {
    ...chapter, n: patch.n ?? chapter.n, title: patch.title?.trim() ?? chapter.title, updatedAt: nowIso(),
    paragraphs: patch.paragraphs ?? chapter.paragraphs, pageKeys: patch.pageKeys ?? chapter.pageKeys,
    audio: chapter.audio && patch.n !== undefined ? { ...chapter.audio, n: patch.n } : chapter.audio,
  }
  await repo.saveChapter(next)
  return toAuthorChapter(next)
}

export async function publishChapter(chapterId: string, viewer: Me | null): Promise<AuthorChapter> {
  const repo = getRepo()
  const { story, chapter } = await requireChapter(chapterId, viewer)
  if (chapter.status === 'published') return toAuthorChapter(chapter)
  const now = nowIso()
  const next: ChapterRow = { ...chapter, status: 'published', publishedAt: now, updatedAt: now }
  await repo.saveChapter(next)
  // Highest published n, not the count: chapter numbers may have gaps, and progress/comments validate against this.
  const count = Math.max(0, ...(await repo.listChapters(story.id)).filter((c) => c.status === 'published').map((c) => c.n))
  await repo.saveStory({ ...story, chapterCount: count, updatedAt: now })
  await syncHasAudio({ ...story, chapterCount: count, updatedAt: now })
  return toAuthorChapter(next)
}

async function syncHasAudio(story: StoryRow) {
  const repo = getRepo()
  const hasAudio = (await repo.listChapters(story.id)).some((c) => c.audio && c.status === 'published')
  if (hasAudio !== story.hasAudio) await repo.saveStory({ ...story, hasAudio })
}

export async function setChapterAudio(chapterId: string, viewer: Me | null, input: { key: string; durationSec: number; sizeBytes: number }): Promise<ChapterAudio> {
  const repo = getRepo()
  const { story, chapter } = await requireChapter(chapterId, viewer)
  if (story.type !== 'text') throw invalid({ audio: 'Chỉ truyện chữ mới có audio' })
  const owner = story.ownerId ? await repo.findUser(story.ownerId) : null
  if (owner) {
    const { audio } = await quotas(owner.id, owner)
    if (audio.usedBytes - (chapter.audio?.sizeBytes ?? 0) + input.sizeBytes > audio.limitBytes) throw new AppError('QUOTA_EXCEEDED', 413, 'Vượt hạn mức dung lượng audio')
  }
  const audio: ChapterAudio = { n: chapter.n, url: input.key, durationSec: input.durationSec, sizeBytes: input.sizeBytes, narrator: story.author.name }
  await repo.saveChapter({ ...chapter, audio, updatedAt: nowIso() })
  await syncHasAudio(story)
  return (await repo.findChapterById(chapter.id))?.audio ?? audio
}

export async function removeChapterAudio(chapterId: string, viewer: Me | null): Promise<void> {
  const { story, chapter } = await requireChapter(chapterId, viewer)
  await getRepo().saveChapter({ ...chapter, audio: null, updatedAt: nowIso() })
  await syncHasAudio(story)
}

// The edit page only knows the chapter id; this resolves the story it belongs to plus the data the form needs.
export async function getAuthorChapterContext(chapterId: string, viewer: Me | null) {
  const { story, chapter } = await requireChapter(chapterId, viewer)
  return { storyId: story.id, storyTitle: story.title, type: story.type, chapter: toAuthorChapter(chapter), input: await getAuthorChapter(chapterId, viewer) }
}
