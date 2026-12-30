import type { AdminUser } from '@truyenoi/api/types'
import { AppError } from '@truyenoi/api/errors'
import { mergeReaderSettings } from '@truyenoi/api/reader-settings'
import { norm } from '@truyenoi/api/text'
import { ADMIN_NOT_BANNED_MESSAGE } from '@/server/auth-policy'
import type { Repo } from '@/server/repo'
import type { SeedUser } from './data'
import { cp, pageOf, st } from './state'

// Seed rows carry no mute and no ban; they live in st().mutes, which hideReported writes, and st().bans.
const out = (u: SeedUser): AdminUser => ({ ...cp(u), mutedUntil: st().mutes.get(u.id) ?? null, bannedAt: st().bans.get(u.id) ?? null })

export const userMethods: Pick<Repo, 'findUser' | 'findUserByEmail' | 'queryUsers' | 'updateUser' | 'banUser' | 'setShowAdult' | 'saveReaderSettings'> = {
  async findUser(id) {
    const u = st().users.find((x) => x.id === id)
    if (!u) return null
    const avatarUrl = st().avatars.get(id) ?? null
    return { ...out(u), showAdult: st().showAdult.has(id), readerSettings: cp(st().readerSettings.get(id) ?? null), avatarKey: avatarUrl, avatarUrl, authorName: st().authorNames.get(id) ?? null }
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
    if (patch.bannedAt === null) st().bans.delete(id)
    return out(u)
  },
  // No sessions in mock mode: its one account is the admin's own, which cannot be banned.
  async banUser(id, at) {
    const u = st().users.find((x) => x.id === id)
    if (!u) return false
    if (u.role === 'admin') throw new AppError('CONFLICT', 409, ADMIN_NOT_BANNED_MESSAGE)
    if (!st().bans.has(id)) st().bans.set(id, at)
    st().userReports = st().userReports.filter((r) => r.reportedId !== id)
    return true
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
