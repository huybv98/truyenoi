import { norm } from '@/lib/text'
import type { Repo } from '@/server/repo'
import { pageOf, pushNotice, st, storyRow } from './state'

export const adminStoryMethods: Pick<Repo, 'queryAdminStories' | 'restoreStory'> = {
  // Stable sort: equal times keep insertion order, as seq does in Postgres.
  async queryAdminStories(o) {
    const nq = o.nq
    const all = st().stories.filter((s) =>
      (!nq || norm(s.title).includes(nq) || norm(s.author.name).includes(nq)) &&
      (!o.moderation || s.moderation === o.moderation) &&
      (o.note === undefined || s.moderationNote === o.note) &&
      (o.adult === undefined || s.adult === o.adult))
    return pageOf(all.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), o)
  },
  async restoreStory(id, d) {
    const s = storyRow(id)
    if (s?.moderation !== 'rejected' || s.moderationNote !== d.note) return false
    s.moderation = 'approved'
    s.moderationNote = null
    if (d.notice) pushNotice(d.notice)
    return true
  },
}
