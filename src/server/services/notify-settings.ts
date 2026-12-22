import type { Me, Notification, NotifySettings, NotifySettingsInput } from '@/lib/api/types'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { notFound, nowIso, requireSession } from './shared'

const KINDS: Notification['kind'][] = ['new_chapter', 'reply', 'system']

async function load(viewer: Me | null) {
  const me = requireSession(viewer)
  const s = await getRepo().getNotifySettings(me.id)
  if (!s) throw notFound('Không tìm thấy người dùng')
  return { id: me.id, ...s }
}

export async function getNotifySettings(viewer: Me | null): Promise<NotifySettings> {
  const s = await load(viewer)
  return { kinds: KINDS.filter((k) => !s.mutedKinds.includes(k)), emailDigest: s.digestAt !== null, emailVerified: s.emailVerified }
}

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
