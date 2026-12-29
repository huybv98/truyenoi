import type { AdminReport, ReportKind } from '@truyenoi/api/types'
import type { ClaimRow, Repo } from '@/server/repo'
import { chapterReportItems, dropChapterReports } from './chapter-reports'
import { cp, must, pageOf, pushNotice, recount, st, storyRow } from './state'

interface Report { userId: string; reason: string; note?: string | null; createdAt: string }

// < on strings is code-unit order, the Postgres repo's collate "C".
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function byItem<R extends Report>(list: R[], key: (r: R) => string): Map<string, R[]> {
  const out = new Map<string, R[]>()
  for (const r of list) out.set(key(r), [...(out.get(key(r)) ?? []), r])
  return out
}

// storyId null: a reported person, who belongs to no story.
function toReport(kind: ReportKind, item: { id: string; body: string; user: { id: string; name: string }; storyId: string | null }, stars: number | null, reports: Report[]): AdminReport {
  const s = item.storyId === null ? null : must(storyRow(item.storyId), `story ${item.storyId}`)
  const newest = [...reports].sort((a, b) => cmp(b.createdAt, a.createdAt) || cmp(a.userId, b.userId))
  return {
    kind, id: item.id, body: item.body, stars, user: { id: item.user.id, name: item.user.name }, story: s && { slug: s.slug, title: s.title },
    reportCount: reports.length, lastReportedAt: newest[0].createdAt, reasons: newest.slice(0, 3).map((r) => (r.note ? `${r.reason}: ${r.note}` : r.reason)),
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
  out.push(...chapterReportItems())
  for (const [id, list] of byItem(st().storyReports, (r) => r.storyId)) {
    const s = storyRow(id)
    if (s) out.push(toReport('story', { id, body: s.title, user: s.author, storyId: id }, null, list))
  }
  for (const [id, list] of byItem(st().userReports, (r) => r.reportedId)) {
    const u = st().users.find((x) => x.id === id)
    if (u) out.push(toReport('user', { id, body: u.name, user: u, storyId: null }, null, list))
  }
  return out.sort((a, b) => b.reportCount - a.reportCount || cmp(b.lastReportedAt, a.lastReportedAt) || cmp(a.kind, b.kind) || cmp(a.id, b.id))
}

const dropStoryReports = (id: string): boolean => {
  const before = st().storyReports.length
  st().storyReports = st().storyReports.filter((r) => r.storyId !== id)
  return st().storyReports.length < before
}
const dropUserReports = (id: string): boolean => {
  const before = st().userReports.length
  st().userReports = st().userReports.filter((r) => r.reportedId !== id)
  return st().userReports.length < before
}

// Same steps as the Postgres repo's hideReported; returns the writer, or null when nothing was hidden.
function hide(kind: ReportKind, id: string): string | null {
  // A chapter is never deleted from the report queue; its author fixes it (the service refuses before this).
  // A story is taken down by takeDownReported.
  if (kind === 'chapter' || kind === 'story') return null
  if (kind === 'user') return dropUserReports(id) ? id : null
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

export const moderationMethods: Pick<Repo, 'queryReports' | 'hideReported' | 'dismissReports' | 'insertStoryReport' | 'insertUserReport' | 'takeDownReported' | 'findMutedUntil' | 'insertClaim' | 'findClaim' | 'queryClaims' | 'decideClaim'> = {
  async queryReports(p) { return pageOf(reported().filter((r) => !p.kinds || p.kinds.includes(r.kind)), p) },
  async hideReported(kind, id, muteUntil) {
    const writer = hide(kind, id)
    if (writer === null) return false
    const old = st().mutes.get(writer)
    if (muteUntil && (!old || old < muteUntil)) st().mutes.set(writer, muteUntil)
    return true
  },
  async dismissReports(kind, id) {
    if (kind === 'chapter') return dropChapterReports(id)
    if (kind === 'story') return dropStoryReports(id)
    if (kind === 'user') return dropUserReports(id)
    const before = st().reports.length + st().reviewReports.length
    if (kind === 'comment') st().reports = st().reports.filter((r) => r.commentId !== id)
    else st().reviewReports = st().reviewReports.filter((r) => r.reviewId !== id)
    return st().reports.length + st().reviewReports.length < before
  },
  async insertStoryReport(row) {
    if (!st().storyReports.some((r) => r.storyId === row.storyId && r.userId === row.userId)) st().storyReports.push(cp(row))
  },
  async insertUserReport(row) {
    if (!st().userReports.some((r) => r.reportedId === row.reportedId && r.userId === row.userId)) st().userReports.push(cp(row))
  },
  async takeDownReported(storyId, d) {
    if (!dropStoryReports(storyId)) return false
    const s = must(storyRow(storyId), `story ${storyId}`)
    if (s.moderation === 'rejected') return true
    Object.assign(s, { moderation: 'rejected', moderationNote: d.note })
    if (d.notice) pushNotice(d.notice)
    return true
  },
  async findMutedUntil(userId) { return st().mutes.get(userId) ?? null },

  async insertClaim({ now, ...c }) {
    const row: ClaimRow = { id: `k${++st().seq}`, ...c, status: 'open', createdAt: new Date(now).toISOString(), decidedAt: null, decidedBy: null }
    st().claims.push(row)
    return cp(row)
  },
  async findClaim(id) { return cp(st().claims.find((c) => c.id === id) ?? null) },
  async queryClaims(o) {
    const all = st().claims.filter((c) => c.status === o.status).sort((a, b) => cmp(a.createdAt, b.createdAt) || cmp(a.id, b.id))
      .map((c) => { const s = must(storyRow(c.storyId), `story ${c.storyId}`); return { ...c, story: { slug: s.slug, title: s.title } } })
    return pageOf(all, o)
  },
  async decideClaim(id, d) {
    const c = st().claims.find((x) => x.id === id)
    if (c?.status !== 'open') return false
    const decided = { status: d.status, decidedAt: new Date(d.now).toISOString(), decidedBy: d.by }
    Object.assign(c, decided)
    if (d.status === 'removed') {
      Object.assign(must(storyRow(c.storyId), `story ${c.storyId}`), { moderation: 'rejected', moderationNote: d.note })
      for (const x of st().claims) if (x.storyId === c.storyId && x.status === 'open') Object.assign(x, decided)
    }
    if (d.notice) pushNotice(d.notice)
    return true
  },
}
