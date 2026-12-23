import { and, eq, gte, sql } from 'drizzle-orm'
import type { AuthorChapterReport, ChapterReportReason } from '@truyenoi/api/types'
import { db } from '@/server/db/client'
import { chapterReports, chapters, notifications } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { insertNotice } from './notifications'

const isoSql = (col: string) => sql.raw(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`)
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

type Sel = { chapter_id: string; n: number; title: string; reason: ChapterReportReason; note: string | null; created_at: string }

export const chapterReportMethods: Pick<Repo, 'insertChapterReport' | 'listChapterReports'> = {
  async insertChapterReport(r, notice) {
    return db().transaction(async (tx) => {
      // The chapter lock serialises reports on one chapter, so the second one sees the first one's notice.
      await tx.execute(sql`select 1 from ${chapters} where id = ${r.chapterId} for update`)
      const added = await tx.insert(chapterReports).values({ ...r, createdAt: new Date(r.createdAt) }).onConflictDoNothing().returning({ id: chapterReports.chapterId })
      if (!added.length) return false
      if (notice) {
        const [sent] = await tx.select({ id: notifications.id }).from(notifications)
          .where(and(eq(notifications.userId, notice.userId), eq(notifications.href, notice.href), gte(notifications.createdAt, new Date(notice.since)))).limit(1)
        if (!sent) await insertNotice(tx, notice)
      }
      return true
    })
  },
  async listChapterReports(storyId) {
    const { rows } = await db().execute<Sel>(sql`select ch.id as chapter_id, ch.n, ch.title, x.reason, x.note, ${isoSql('x.created_at')} as created_at
      from ${chapterReports} x join ${chapters} ch on ch.id = x.chapter_id where ch.story_id = ${storyId}
      order by x.created_at desc, x.user_id collate "C"`)
    const out = new Map<string, AuthorChapterReport>()
    for (const r of rows) {
      const g = out.get(r.chapter_id) ?? { chapterId: r.chapter_id, n: r.n, title: r.title, reportCount: 0, lastReportedAt: r.created_at, items: [] }
      g.reportCount++
      g.items.push({ reason: r.reason, note: r.note, createdAt: r.created_at })
      out.set(r.chapter_id, g)
    }
    return [...out.values()].sort((a, b) => cmp(b.lastReportedAt, a.lastReportedAt) || a.n - b.n)
  },
}
