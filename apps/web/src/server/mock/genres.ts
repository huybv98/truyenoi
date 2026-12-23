import { AppError } from '@truyenoi/api/errors'
import type { Repo } from '@/server/repo'
import { st } from './state'

export const genreMethods: Pick<Repo, 'insertGenre' | 'renameGenre' | 'reorderGenres' | 'deleteGenre'> = {
  async insertGenre(g) {
    if (st().genres.some((x) => x.slug === g.slug)) throw new AppError('CONFLICT', 409, 'Thể loại này đã có')
    st().genres.push({ ...g })
  },
  // Story rows carry copies of their genres (Postgres joins them), so the new name is written into each.
  async renameGenre(slug, name) {
    const g = st().genres.find((x) => x.slug === slug)
    if (!g) return false
    g.name = name
    for (const s of st().stories) s.genres = s.genres.map((x) => (x.slug === slug ? { ...x, name } : x))
    return true
  },
  async reorderGenres(slugs) {
    const bySlug = new Map(st().genres.map((g) => [g.slug, g]))
    if (slugs.length !== bySlug.size || new Set(slugs).size !== slugs.length || slugs.some((s) => !bySlug.has(s))) return false
    st().genres = slugs.map((s) => bySlug.get(s)!)
    // Story rows list their genres in genre order, as the Postgres join does.
    const pos = new Map(slugs.map((s, i) => [s, i]))
    for (const s of st().stories) s.genres = [...s.genres].sort((a, b) => pos.get(a.slug)! - pos.get(b.slug)!)
    return true
  },
  async deleteGenre(slug) {
    if (!st().genres.some((g) => g.slug === slug)) return null
    const n = st().stories.filter((s) => s.genres.some((g) => g.slug === slug)).length
    if (n === 0) st().genres = st().genres.filter((g) => g.slug !== slug)
    return n
  },
}
