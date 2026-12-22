import { serverEnv } from '@/server/env'

export interface PushTarget { endpoint: string; p256dh: string; auth: string }
export type PushResult = 'ok' | 'gone' | 'failed'

const TTL_SEC = 86_400
const TIMEOUT_MS = 5_000

// The one place that talks to push services. web-push is imported on demand so mock mode never loads it.
export async function sendPush(t: PushTarget, payload: string): Promise<PushResult> {
  const { vapid, siteUrl } = serverEnv()
  if (!vapid) return 'failed'
  const { default: webpush } = await import('web-push')
  try {
    await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
      TTL: TTL_SEC, timeout: TIMEOUT_MS,
      // Push services want an https or mailto contact; a dev site on http has neither.
      vapidDetails: { subject: siteUrl.startsWith('https://') ? siteUrl : 'mailto:dev@example.com', publicKey: vapid.publicKey, privateKey: vapid.privateKey },
    })
    return 'ok'
  } catch (e) {
    const status = e instanceof webpush.WebPushError ? e.statusCode : null
    if (status === 404 || status === 410) return 'gone'
    // The endpoint is a secret, so only its host is logged.
    console.error('push failed', new URL(t.endpoint).hostname, status ?? (e instanceof Error ? e.message : e))
    return 'failed'
  }
}
