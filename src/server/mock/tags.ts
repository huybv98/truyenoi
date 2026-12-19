import type { Repo } from '@/server/repo'
import { cp, st } from './state'

// < on strings is code-unit order, the Postgres repo's collate "C".
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export const tagMethods: Pick<Repo, 'storyTags' | 'setStoryTags' | 'searchTags'> = {
  async storyTags(storyId) {
    const bySlug = new Map(st().tags.map((t) => [t.slug, t]))
    return cp((st().storyTags.get(storyId) ?? []).map((s) => bySlug.get(s)!))
  },
  async setStoryTags(storyId, tags) {
    for (const t of tags) if (!st().tags.some((x) => x.slug === t.slug)) st().tags.push({ ...t })
    st().storyTags.set(storyId, tags.map((t) => t.slug))
  },
  async searchTags(part, limit) {
    const uses = new Map<string, number>()
    for (const list of st().storyTags.values()) for (const s of list) uses.set(s, (uses.get(s) ?? 0) + 1)
    return cp(st().tags.filter((t) => uses.has(t.slug) && t.slug.includes(part))
      .sort((a, b) => uses.get(b.slug)! - uses.get(a.slug)! || cmp(a.slug, b.slug)).slice(0, limit))
  },
}
