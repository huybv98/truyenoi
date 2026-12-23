import type { AdminUser } from '@truyenoi/api/types'
import { mergeReaderSettings } from '@truyenoi/api/reader-settings'
import { norm } from '@truyenoi/api/text'
import type { Repo } from '@/server/repo'
import { cp, pageOf, st } from './state'

// Seed rows carry no mute; it lives in st().mutes, which hideReported writes.
const out = (u: Omit<AdminUser, 'mutedUntil'>): AdminUser => ({ ...cp(u), mutedUntil: st().mutes.get(u.id) ?? null })

export const userMethods: Pick<Repo, 'findUser' | 'findUserByEmail' | 'queryUsers' | 'updateUser' | 'setShowAdult' | 'saveReaderSettings'> = {
  async findUser(id) {
    const u = st().users.find((x) => x.id === id)
    if (!u) return null
    const avatarUrl = st().avatars.get(id) ?? null
    return { ...out(u), showAdult: st().showAdult.has(id), readerSettings: cp(st().readerSettings.get(id) ?? null), avatarKey: avatarUrl, avatarUrl }
  },
  async findUserByEmail(email) { const u = st().users.find((x) => x.email === email); return u ? out(u) : null },
  async queryUsers(o) {
    const nq = o.nq
    const page = pageOf(st().users.filter((u) => (!nq || norm(u.name).includes(nq) || norm(u.email).includes(nq)) && (!o.role || u.role === o.role)), o)
    return { ...page, rows: page.rows.map(out) }
  },
  async updateUser(id, patch) {
    const u = st().users.find((x) => x.id === id)
    if (!u) return null
    // Field by field: Object.fromEntries would widen the patch to `any`.
    if (patch.role !== undefined) u.role = patch.role
    if (patch.imageQuotaBytes !== undefined) u.imageQuotaBytes = patch.imageQuotaBytes
    if (patch.audioQuotaBytes !== undefined) u.audioQuotaBytes = patch.audioQuotaBytes
    if (patch.mutedUntil === null) st().mutes.delete(id)
    return out(u)
  },
  async setShowAdult(userId, on) {
    if (on) st().showAdult.add(userId)
    else st().showAdult.delete(userId)
  },
  async saveReaderSettings(userId, s) {
    const next = mergeReaderSettings(st().readerSettings.get(userId) ?? null, cp(s))
    st().readerSettings.set(userId, cp(next))
    return cp(next)
  },
}
