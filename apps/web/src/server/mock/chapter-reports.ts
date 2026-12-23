import type { AdminReport, AuthorChapterReport } from '@truyenoi/api/types'
import type { ChapterReportRow, Repo } from '@/server/repo'
import { chapterRow } from './chapters'
import { cp, pushNotice, st, storyRow } from './state'

// < on strings is code-unit order, the Postgres repo's collate "C".
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const newestFirst = (a: ChapterReportRow, b: ChapterReportRow) => cmp(b.createdAt, a.createdAt) || cmp(a.userId, b.userId)

// Open reports grouped by chapter. deleteChapter and deleteStory drop a chapter's reports, as the cascade does.
function byChapter(): { chapter: NonNullable<ReturnType<typeof chapterRow>>; list: ChapterReportRow[] }[] {
  const out = new Map<string, ChapterReportRow[]>()
  for (const r of st().chapterReports) out.set(r.chapterId, [...(out.get(r.chapterId) ?? []), r])
  return [...out].flatMap(([id, list]) => {
    const chapter = chapterRow(id)
    return chapter ? [{ chapter, list: list.sort(newestFirst) }] : []
  })
}

// Rows for the admin report queue, in the Postgres repo's shape: reasons are `code` or `code: note`, newest three.
export function chapterReportItems(): AdminReport[] {
  return byChapter().map(({ chapter, list }) => {
    const s = storyRow(chapter.storyId)!
    return {
      kind: 'chapter', id: chapter.id, body: `Chương ${chapter.n}: ${chapter.title}`, stars: null, user: { id: s.author.id, name: s.author.name },
      story: { slug: s.slug, title: s.title }, reportCount: list.length, lastReportedAt: list[0].createdAt,
      reasons: list.slice(0, 3).map((r) => (r.note ? `${r.reason}: ${r.note}` : r.reason)), chapterN: chapter.n,
    }
  })
}

export function dropChapterReports(chapterId: string): boolean {
  const before = st().chapterReports.length
  st().chapterReports = st().chapterReports.filter((r) => r.chapterId !== chapterId)
  return st().chapterReports.length < before
}

export const chapterReportMethods: Pick<Repo, 'insertChapterReport' | 'listChapterReports'> = {
  async insertChapterReport(r, notice) {
    if (st().chapterReports.some((x) => x.chapterId === r.chapterId && x.userId === r.userId)) return false
    st().chapterReports.push({ ...r, createdAt: new Date(r.createdAt).toISOString() })
    if (notice && !st().notices.some((x) => x.userId === notice.userId && x.href === notice.href && x.createdAt >= new Date(notice.since).toISOString())) pushNotice(notice)
    return true
  },
  async listChapterReports(storyId) {
    const rows: AuthorChapterReport[] = byChapter().filter(({ chapter }) => chapter.storyId === storyId).map(({ chapter, list }) => ({
      chapterId: chapter.id, n: chapter.n, title: chapter.title, reportCount: list.length, lastReportedAt: list[0].createdAt,
      items: list.map((x) => ({ reason: x.reason, note: x.note, createdAt: x.createdAt })),
    }))
    return cp(rows.sort((a, b) => cmp(b.lastReportedAt, a.lastReportedAt) || a.n - b.n))
  },
}
