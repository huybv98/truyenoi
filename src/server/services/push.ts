import { after } from 'next/server'
import { noticeText } from '@/lib/notice-text'
import { serverEnv } from '@/server/env'
import { sendPush, type PushTarget } from '@/server/push-send'
import { getRepo, isMockMode, type PendingPush } from '@/server/repo'

// Must not import ./shared: shared.ts calls into this file.

// Small, because a function killed mid-batch loses the batch it had claimed.
const BATCH = 20
const BUDGET_MS = 8_000
// Older than this is stale news; it also keeps a backlog from flooding out the day VAPID keys are first set.
const MAX_AGE_MS = 48 * 3600_000

// null: push is off (mock mode, or no VAPID keys).
export const pushPublicKey = (): string | null => (isMockMode() ? null : serverEnv().vapid?.publicKey ?? null)

const payloadOf = (n: PendingPush) => JSON.stringify({
  id: n.id, body: noticeText(n).text, href: n.href,
  // Same tag replaces: ten chapters of one story in a row leave one notification. The id says nothing about the story.
  tag: n.kind === 'new_chapter' && n.storyId ? `story:${n.storyId}` : `notice:${n.id}`,
})

async function deliverOne(send: typeof sendPush, t: PushTarget, payload: string): Promise<void> {
  try {
    if ((await send(t, payload)) === 'gone') await getRepo().deletePushSubscription(t.endpoint)
  } catch (e) {
    console.error('push failed', e)
  }
}

// Sends what waits in the notifications table, oldest first. Claimed before sending, so a notification goes out at most once;
// what the time budget leaves waits for the next run.
export async function deliverPushes({ budgetMs = BUDGET_MS, send }: { budgetMs?: number; send?: typeof sendPush } = {}): Promise<void> {
  const sender = send ?? (pushPublicKey() ? sendPush : null)
  if (!sender) return
  const start = Date.now()
  let claimed: PendingPush[]
  do {
    claimed = await getRepo().claimPushes(BATCH, new Date(Date.now() - MAX_AGE_MS).toISOString())
    await Promise.all(claimed.flatMap((n) => { const payload = payloadOf(n); return n.targets.map((t) => deliverOne(sender, t, payload)) }))
  } while (claimed.length === BATCH && Date.now() - start < budgetMs)
}

// Call after a write that created notifications: sends once the response is out, so a slow push service never delays or
// fails the request. Whatever is missed (after() is best effort) goes with the next publishDue or the daily cron.
export function deliverSoon(): void {
  try {
    if (pushPublicKey()) after(() => deliverPushes().catch((e: unknown) => { console.error('deliverPushes failed', e) }))
  } catch (e) {
    console.error('deliverSoon failed', e)
  }
}
