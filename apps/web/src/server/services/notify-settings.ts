import { NOTICE_KINDS } from '@truyenoi/api/account'
import type { PushDeviceInput, PushSubscriptionInput } from '@truyenoi/api/schemas'
import type { Me, NotifySettings, NotifySettingsInput } from '@truyenoi/api/types'
import { serverEnv } from '@/server/env'
import { AppError } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { getRepo, isMockMode } from '@/server/repo'
import { isUnsubscribeToken } from '@/server/unsubscribe'
import { appPushAvailable, pushPublicKey } from './push'
import { notFound, nowIso, requireSession } from './shared'

const KINDS = NOTICE_KINDS.map((k) => k.value)

async function load(viewer: Me | null) {
  const me = requireSession(viewer)
  const s = await getRepo().getNotifySettings(me.id)
  if (!s) throw notFound('Không tìm thấy người dùng')
  return { id: me.id, ...s }
}

// Mock mode sends nothing but keeps the email row, so its screen can be seen and tested.
const emailAvailable = () => isMockMode() || serverEnv().smtp !== undefined

export async function getNotifySettings(viewer: Me | null): Promise<NotifySettings> {
  const s = await load(viewer)
  return { kinds: KINDS.filter((k) => !s.mutedKinds.includes(k)), emailDigest: s.digestAt !== null, emailVerified: s.emailVerified, emailAvailable: emailAvailable(), appPushAvailable: appPushAvailable() }
}

// What this server can send to the web with.
export const notifyChannels = (): { pushKey: string | null; emailAvailable: boolean } =>
  ({ pushKey: pushPublicKey(), emailAvailable: emailAvailable() })

export async function saveNotifySettings(viewer: Me | null, input: NotifySettingsInput): Promise<NotifySettings> {
  const { kinds, emailDigest } = input
  const cur = await load(viewer)
  // Anyone can sign up with someone else's address, so the digest goes only to an address its owner has proven.
  if (emailDigest && !cur.emailVerified) throw new AppError('EMAIL_UNVERIFIED', 409, 'Email chưa được xác minh')
  await getRepo().saveNotifySettings(cur.id, {
    ...(kinds && { mutedKinds: KINDS.filter((k) => !kinds.includes(k)) }),
    // Turning on starts from now, so old notices are not mailed. Already on keeps its time: moving it would skip waiting ones.
    ...(emailDigest !== undefined && { digestAt: emailDigest ? cur.digestAt ?? nowIso() : null }),
  })
  return getNotifySettings(viewer)
}

// From the link in a digest email, so the signature stands in for a session. Mock mode has no secret and sends no such link.
export async function unsubscribeEmail(userId: string, token: string): Promise<void> {
  if (isMockMode() || !isUnsubscribeToken(userId, token)) throw new AppError('VALIDATION_ERROR', 400, 'Liên kết hủy không hợp lệ')
  await getRepo().saveNotifySettings(userId, { digestAt: null })
}

// Who a browser or phone is registered for; both count toward one rate limit.
async function pushOwner(viewer: Me | null, sessionId: string | null) {
  const me = requireSession(viewer)
  // The session ended between the viewer check and here.
  if (!sessionId) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  await rateLimit(`push:${me.id}`, 60, 3600)
  return { userId: me.id, sessionId, now: nowIso() }
}

export async function savePush(viewer: Me | null, sessionId: string | null, s: PushSubscriptionInput): Promise<void> {
  await getRepo().savePushSubscription({ endpoint: s.endpoint, ...s.keys, ...(await pushOwner(viewer, sessionId)) })
}

export async function savePushDevice(viewer: Me | null, sessionId: string | null, d: PushDeviceInput): Promise<void> {
  await getRepo().savePushDevice({ ...d, ...(await pushOwner(viewer, sessionId)) })
}

// Any signed-in user may remove an endpoint or a token: it is a secret only that browser or phone knows, and it may now
// belong to a different account than the one that registered it.
export async function deletePush(viewer: Me | null, endpoint: string): Promise<void> {
  requireSession(viewer)
  await getRepo().deletePushSubscription(endpoint)
}

export async function deletePushDevice(viewer: Me | null, token: string): Promise<void> {
  requireSession(viewer)
  await getRepo().deletePushDevice(token)
}
