import type { Repo } from '@/server/repo'
import { cp, st } from './state'

const settingsOf = (userId: string) => st().notify.get(userId) ?? { mutedKinds: [], digestAt: null }

export const pushMethods: Pick<Repo, 'getNotifySettings' | 'saveNotifySettings' | 'savePushSubscription' | 'deletePushSubscription' | 'savePushDevice' | 'deletePushDevice' | 'saveTickets' | 'takeTickets' | 'deleteTickets' | 'deleteSessions' | 'claimPushes' | 'listDigests' | 'finishDigest'> = {
  // Seeded users count as verified, as in the Postgres seed.
  async getNotifySettings(userId) {
    return st().users.some((u) => u.id === userId) ? { ...cp(settingsOf(userId)), emailVerified: true } : null
  },
  async saveNotifySettings(userId, p) {
    const cur = settingsOf(userId)
    st().notify.set(userId, cp({ mutedKinds: p.mutedKinds ?? cur.mutedKinds, digestAt: p.digestAt === undefined ? cur.digestAt : p.digestAt }))
  },
  // Mock mode never sends push (pushPublicKey is null, appPushAvailable false), so there is no device to remember.
  async savePushSubscription() {},
  async deletePushSubscription() {},
  async savePushDevice() {},
  async deletePushDevice() {},
  async saveTickets() {},
  async takeTickets() { return [] },
  async deleteTickets() {},
  async deleteSessions() {},
  async claimPushes() { return [] },
  // Nor does it send email: the cron that would is off in mock mode.
  async listDigests() { return [] },
  async finishDigest() {},
}
