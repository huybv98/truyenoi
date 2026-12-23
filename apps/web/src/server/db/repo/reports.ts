import { eq, or, sql, type SQL } from 'drizzle-orm'
import type { AdminReport, ReportKind } from '@truyenoi/api/types'
import { db, type Db } from '@/server/db/client'
import { chapterReports, chapters, commentReports, comments, reviewReports, reviews, stories, user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { recount } from './reviews'
import { lockStory } from './stories'

// ISO text in SQL, so the row needs no driver-specific timestamp parsing and matches mock mode's toISOString().
const isoSql = (col: string) => sql.raw(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`)

type ReportSel = { kind: ReportKind; id: string; body: string; stars: number | null; user_id: string; user_name: string; slug: string; title: string; n: number; last: string; reasons: string[]; chapter_n: number | null }

// Ids sort with collate "C" (code-unit order), like mock mode's < on strings. A reported chapter's "writer" is the story's
// author (pen name), and its reasons are `code` or `code: note`, which the service turns into labels.
const grouped = sql`
  select 'comment' as kind, c.id, c.body, null::int as stars, c.user_id, u.name as user_name, c.story_id, count(*)::int as n, max(x.created_at) as last,
    (array_agg(x.reason order by x.created_at desc, x.user_id collate "C"))[1:3] as reasons, null::int as chapter_n
  from ${commentReports} x join ${comments} c on c.id = x.comment_id join ${user} u on u.id = c.user_id group by c.id, u.name
  union all
  select 'review', v.id, v.body, v.stars, v.user_id, u.name, v.story_id, count(*)::int, max(x.created_at),
    (array_agg(x.reason order by x.created_at desc, x.user_id collate "C"))[1:3], null::int
  from ${reviewReports} x join ${reviews} v on v.id = x.review_id join ${user} u on u.id = v.user_id group by v.id, u.name
  union all
  select 'chapter', ch.id, 'Chương ' || ch.n || ': ' || ch.title, null::int, s.author_id, s.author_name, ch.story_id, count(*)::int, max(x.created_at),
    (array_agg(x.reason || coalesce(': ' || x.note, '') order by x.created_at desc, x.user_id collate "C"))[1:3], ch.n
  from ${chapterReports} x join ${chapters} ch on ch.id = x.chapter_id join ${stories} s on s.id = ch.story_id group by ch.id, s.author_id, s.author_name`

// Writer and story of the item, or null when it is gone.
async function findItem(tx: Db, kind: Exclude<ReportKind, 'chapter'>, id: string): Promise<{ storyId: string; userId: string } | null> {
  const t = kind === 'comment' ? comments : reviews
  const [r] = await tx.select({ storyId: t.storyId, userId: t.userId }).from(t).where(eq(t.id, id))
  return r ?? null
}
async function hasReports(tx: Db, kind: Exclude<ReportKind, 'chapter'>, id: string): Promise<boolean> {
  const rows = kind === 'comment'
    ? await tx.select({ id: commentReports.commentId }).from(commentReports).where(eq(commentReports.commentId, id)).limit(1)
    : await tx.select({ id: reviewReports.reviewId }).from(reviewReports).where(eq(reviewReports.reviewId, id)).limit(1)
  return rows.length > 0
}

export const reportMethods: Pick<Repo, 'queryReports' | 'hideReported' | 'dismissReports' | 'findMutedUntil'> = {
  async queryReports(p) {
    const kinds: ReportKind[] = p.kinds ?? ['comment', 'review', 'chapter']
    // A kind left out counts 0, so total matches the rows the filter keeps.
    const counted = (k: ReportKind, q: SQL) => (kinds.includes(k) ? q : sql`0`)
    const [{ rows }, { rows: [{ total }] }] = await Promise.all([
      db().execute<ReportSel>(sql`select r.kind, r.id, r.body, r.stars, r.user_id, r.user_name, s.slug, s.title, r.n, ${isoSql('r.last')} as last, r.reasons, r.chapter_n
        from (${grouped}) r join ${stories} s on s.id = r.story_id
        where r.kind in (${sql.join(kinds.map((k) => sql`${k}`), sql`, `)})
        order by r.n desc, r.last desc, r.kind, r.id collate "C" limit ${p.pageSize} offset ${(p.page - 1) * p.pageSize}`),
      db().execute<{ total: number }>(sql`select ((${counted('comment', sql`select count(distinct comment_id) from ${commentReports}`)})
        + (${counted('review', sql`select count(distinct review_id) from ${reviewReports}`)})
        + (${counted('chapter', sql`select count(distinct chapter_id) from ${chapterReports}`)}))::int as total`),
    ])
    const out: AdminReport[] = rows.map((r) => ({
      kind: r.kind, id: r.id, body: r.body, stars: r.stars, user: { id: r.user_id, name: r.user_name }, story: { slug: r.slug, title: r.title },
      reportCount: r.n, lastReportedAt: r.last, reasons: r.reasons, ...(r.chapter_n !== null && { chapterN: r.chapter_n }),
    }))
    return { rows: out, total }
  },
  // Same lock as every other write of commentCount and rating. The report check runs again under it: an admin who lost a race
  // finds the item gone (its reports cascaded) and changes nothing.
  async hideReported(kind, id, muteUntil) {
    // A chapter is never deleted from the report queue; its author fixes it (the service refuses before this).
    if (kind === 'chapter') return false
    return db().transaction(async (tx) => {
      const item = await findItem(tx, kind, id)
      if (!item) return false
      await lockStory(tx, item.storyId)
      if (!(await hasReports(tx, kind, id))) return false
      if (kind === 'comment') {
        // Replies are deleted here rather than by the cascade, so the count sees them.
        const gone = await tx.delete(comments).where(or(eq(comments.id, id), eq(comments.parentId, id))).returning({ id: comments.id })
        await tx.update(stories).set({ commentCount: sql`greatest(${stories.commentCount} - ${gone.length}, 0)` }).where(eq(stories.id, item.storyId))
      } else {
        await tx.delete(reviews).where(eq(reviews.id, id))
        await recount(tx, [item.storyId])
      }
      // greatest() skips a null, and keeps a longer mute already in place.
      if (muteUntil) await tx.update(user).set({ mutedUntil: sql`greatest(${user.mutedUntil}, ${muteUntil}::timestamptz)` }).where(eq(user.id, item.userId))
      return true
    })
  },
  async dismissReports(kind, id) {
    if (kind === 'chapter') return (await db().delete(chapterReports).where(eq(chapterReports.chapterId, id)).returning({ id: chapterReports.chapterId })).length > 0
    const gone = kind === 'comment'
      ? await db().delete(commentReports).where(eq(commentReports.commentId, id)).returning({ id: commentReports.commentId })
      : await db().delete(reviewReports).where(eq(reviewReports.reviewId, id)).returning({ id: reviewReports.reviewId })
    return gone.length > 0
  },
  async findMutedUntil(userId) {
    const [r] = await db().select({ at: user.mutedUntil }).from(user).where(eq(user.id, userId))
    return r?.at ? r.at.toISOString() : null
  },
}
