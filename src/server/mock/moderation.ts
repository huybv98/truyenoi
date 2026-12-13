import type { AdminReport, ReportKind } from '@/lib/api/types'
import type { Repo } from '@/server/repo'
import { must, pageOf, recount, st, storyRow } from './state'

interface Report { userId: string; reason: string; createdAt: string }

// < on strings is code-unit order, the Postgres repo's collate "C".
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function byItem<R extends Report>(list: R[], key: (r: R) => string): Map<string, R[]> {
  const out = new Map<string, R[]>()
  for (const r of list) out.set(key(r), [...(out.get(key(r)) ?? []), r])
  return out
}

function toReport(kind: ReportKind, item: { id: string; body: string; user: { id: string; name: string }; storyId: string }, stars: number | null, reports: Report[]): AdminReport {
  const s = must(storyRow(item.storyId), `story ${item.storyId}`)
  const newest = [...reports].sort((a, b) => cmp(b.createdAt, a.createdAt) || cmp(a.userId, b.userId))
  return {
    kind, id: item.id, body: item.body, stars, user: { id: item.user.id, name: item.user.name }, story: { slug: s.slug, title: s.title },
    reportCount: reports.length, lastReportedAt: newest[0].createdAt, reasons: newest.slice(0, 3).map((r) => r.reason),
  }
}

function reported(): AdminReport[] {
  const out: AdminReport[] = []
  for (const [id, list] of byItem(st().reports, (r) => r.commentId)) {
    const c = st().comments.find((x) => x.id === id)
    if (c) out.push(toReport('comment', c, null, list))
  }
  for (const [id, list] of byItem(st().reviewReports, (r) => r.reviewId)) {
    const r = st().reviews.find((x) => x.id === id)
    if (r) out.push(toReport('review', r, r.stars, list))
  }
  return out.sort((a, b) => b.reportCount - a.reportCount || cmp(b.lastReportedAt, a.lastReportedAt) || cmp(a.kind, b.kind) || cmp(a.id, b.id))
}

// Same steps as the Postgres repo's hideReported; returns the writer, or null when nothing was hidden.
function hide(kind: ReportKind, id: string): string | null {
  if (kind === 'comment') {
    const c = st().comments.find((x) => x.id === id)
    if (!c || !st().reports.some((r) => r.commentId === id)) return null
    const gone = new Set(st().comments.filter((x) => x.id === id || x.parentId === id).map((x) => x.id))
    st().comments = st().comments.filter((x) => !gone.has(x.id))
    st().reports = st().reports.filter((r) => !gone.has(r.commentId))
    for (const l of [...st().likes]) if (gone.has(l.slice(0, l.indexOf('|')))) st().likes.delete(l)
    const s = must(storyRow(c.storyId), `story ${c.storyId}`)
    s.commentCount = Math.max(0, s.commentCount - gone.size)
    return c.user.id
  }
  const r = st().reviews.find((x) => x.id === id)
  if (!r || !st().reviewReports.some((x) => x.reviewId === id)) return null
  st().reviews = st().reviews.filter((x) => x.id !== id)
  st().reviewReports = st().reviewReports.filter((x) => x.reviewId !== id)
  recount(r.storyId)
  return r.user.id
}

export const moderationMethods: Pick<Repo, 'queryReports' | 'hideReported' | 'dismissReports' | 'findMutedUntil'> = {
  async queryReports(p) { return pageOf(reported(), p) },
  async hideReported(kind, id, muteUntil) {
    const writer = hide(kind, id)
    if (writer === null) return false
    const old = st().mutes.get(writer)
    if (muteUntil && (!old || old < muteUntil)) st().mutes.set(writer, muteUntil)
    return true
  },
  async dismissReports(kind, id) {
    const before = st().reports.length + st().reviewReports.length
    if (kind === 'comment') st().reports = st().reports.filter((r) => r.commentId !== id)
    else st().reviewReports = st().reviewReports.filter((r) => r.reviewId !== id)
    return st().reports.length + st().reviewReports.length < before
  },
  async findMutedUntil(userId) { return st().mutes.get(userId) ?? null },
}
