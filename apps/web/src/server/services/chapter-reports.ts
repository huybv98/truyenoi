import type { AuthorChapterReport, ChapterReportInput, Me } from '@truyenoi/api/types'
import { chapterReportReasonSchema } from '@truyenoi/api/schemas'
import { NOTE_MAX, reasonLabel } from '@truyenoi/api/chapter-report'
import { vnDay } from '@/lib/vn-day'
import { AppError } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { getRepo } from '@/server/repo'
import { deliverSoon } from './push'
import { findStoryRow, fitsChapterN, invalid, notFound, nowIso, requireSession, requireStoryAccess, requireUser } from './shared'

// "Báo lỗi chương" (spec 2026-12-19 B4). A reader may hold one open report per chapter; the owner, or a moderator in the
// report queue, closes them all at once when the chapter is fixed.
const REPORTS_PER_HOUR = 10

export async function reportChapter(slug: string, n: number, viewer: Me | null, input: ChapterReportInput): Promise<void> {
  const user = await requireUser(requireSession(viewer).id)
  const reason = chapterReportReasonSchema.safeParse(input.reason)
  if (!reason.success) throw invalid({ reason: 'Chọn một lý do' })
  const note = input.note?.trim() || null
  if (note && note.length > NOTE_MAX) throw invalid({ note: `Ghi chú tối đa ${NOTE_MAX} ký tự` })
  const story = await findStoryRow(slug)
  const chapter = story && Number.isInteger(n) && fitsChapterN(n) ? await getRepo().findChapter(story.id, n) : null
  if (!story || !chapter || chapter.status !== 'published') throw notFound('Không tìm thấy chương')
  await rateLimit(`report-chapter:${user.id}`, REPORTS_PER_HOUR, 3600)
  const now = nowIso()
  // One notice per chapter per Vietnam day, so a broken chapter does not flood the owner's bell.
  const notice = story.ownerId && story.ownerId !== user.id ? {
    userId: story.ownerId, now, since: new Date(`${vnDay(new Date(now))}T00:00:00+07:00`).toISOString(),
    text: `Chương ${chapter.n} của “${story.title}” bị báo lỗi: ${reasonLabel(reason.data)}.`, href: `/tac-gia/truyen/${story.id}?baoloi=${chapter.id}`,
  } : null
  const added = await getRepo().insertChapterReport({ chapterId: chapter.id, userId: user.id, reason: reason.data, note, createdAt: now }, notice)
  if (!added) throw new AppError('CONFLICT', 409, 'Bạn đã báo lỗi chương này, tác giả đang xử lý')
  deliverSoon()
}

export async function listChapterReports(storyId: string, viewer: Me | null): Promise<AuthorChapterReport[]> {
  const story = await requireStoryAccess(storyId, viewer)
  return getRepo().listChapterReports(story.id)
}

export async function closeChapterReports(chapterId: string, viewer: Me | null): Promise<void> {
  const chapter = await getRepo().findChapterById(chapterId)
  if (!chapter) throw notFound('Không tìm thấy chương')
  await requireStoryAccess(chapter.storyId, viewer)
  if (!(await getRepo().dismissReports('chapter', chapterId))) throw new AppError('CONFLICT', 409, 'Báo cáo này đã được xử lý')
}
