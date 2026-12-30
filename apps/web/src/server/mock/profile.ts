import type { Repo } from '@/server/repo'
import { resolveUploadKey } from './keys'
import { st } from './state'

// Comment and review rows keep the writer as they were when written; Postgres joins the user row on every read, so a renamed
// user or a new picture shows on old rows too. This gives mock rows the same live name and picture.
export function withProfile<T extends { user: { id: string; name: string; avatarUrl: string | null } }>(row: T): T {
  const u = st().users.find((x) => x.id === row.user.id)
  return u ? { ...row, user: { ...row.user, name: u.name, avatarUrl: st().avatars.get(u.id) ?? null } } : row
}

export const profileMethods: Pick<Repo, 'updateProfile'> = {
  // Mock mode has no file store: the key is resolved to a seeded picture, as story covers are.
  async updateProfile(userId, p) {
    const u = st().users.find((x) => x.id === userId)
    if (!u) return
    if (p.name !== undefined) u.name = p.name
    if (p.authorName === null) st().authorNames.delete(userId)
    else if (p.authorName !== undefined) st().authorNames.set(userId, p.authorName)
    if (p.avatarKey === null) st().avatars.delete(userId)
    else if (p.avatarKey !== undefined) st().avatars.set(userId, resolveUploadKey('avatar', p.avatarKey))
  },
}
