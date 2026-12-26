import { after } from 'next/server'
import { noticeText } from '@/lib/notice-text'
import { serverEnv } from '@/server/env'
import { goneTickets, RECEIPTS_KEPT_MS, sendExpo } from '@/server/expo-push'
import { sendPush, type PushTarget } from '@/server/push-send'
import { getRepo, isMockMode, type PendingPush } from '@/server/repo'

// Must not import ./shared: shared.ts calls into this file.

// Small, because a function killed mid-batch loses the batch it had claimed.
const BATCH = 20
const BUDGET_MS = 8_000
// Older than this is stale news; it also keeps a backlog from flooding out the day the first key is set.
const MAX_AGE_MS = 48 * 3600_000
// Expo knows the outcome of a message about 15 minutes after it was sent.
const RECEIPT_AFTER_MS = 15 * 60_000
const RECEIPTS_PER_RUN = 300

// null: push is off (mock mode, or no VAPID keys).
export const pushPublicKey = (): string | null => (isMockMode() ? null : serverEnv().vapid?.publicKey ?? null)
export const appPushAvailable = (): boolean => !isMockMode() && serverEnv().expoAccessToken !== undefined

const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

// Same tag replaces: ten chapters of one story in a row leave one notification. The public API shows a
// story's id next to its title, so for a story that must not be named this tag goes only into the web's encrypted payload.
const tagOf = (n: PendingPush) => (n.kind === 'new_chapter' && n.storyId ? `story:${n.storyId}` : `notice:${n.id}`)
// Expo, Google and Apple read the app's tag. All stories that must not be named share one: their text and link are the same, too.
const appTagOf = (n: PendingPush) => (n.kind === 'new_chapter' && !n.storyVisible ? 'story:hidden' : tagOf(n))

const payloadOf = (n: PendingPush) => JSON.stringify({ id: n.id, body: noticeText(n).text, href: n.href, tag: tagOf(n) })

async function deliverOne(send: typeof sendPush, t: PushTarget, payload: string): Promise<void> {
  try {
    if ((await send(t, payload)) === 'gone') await getRepo().deletePushSubscription(t.endpoint)
  } catch (e) {
    console.error('push failed', e)
  }
}

// A failed query carries its parameters, here tokens that let others send to a phone: only names and codes reach the log.
function logFailure(what: string, e: unknown): void {
  const { name, cause } = Object(e) as Record<string, unknown>
  console.error(what, { name, code: (Object(cause) as Record<string, unknown>).code })
}

async function deliverToPhones(send: typeof sendExpo, claimed: PendingPush[]): Promise<void> {
  // Before the send: a phone that registers again while it runs is not the one Expo refuses.
  const sentAt = ago(0)
  try {
    const sent = await send(claimed.flatMap((n) => {
      const { text, publicHref } = noticeText(n)
      return n.devices.map((d) => ({ to: d.token, platform: d.platform, body: text, tag: appTagOf(n), data: { id: n.id, href: publicHref } }))
    }))
    await getRepo().saveTickets(sent.flatMap(({ ticket, token }) => (ticket ? [{ id: ticket, token }] : [])), sentAt)
    for (const r of sent) if (r.gone) await getRepo().deletePushDevice(r.token, sentAt)
  } catch (e) {
    logFailure('app push failed', e)
  }
}

// Most phones that removed the app show up only here, not when a message is sent. Taken before asking: a lost answer costs
// nothing, the next message to that phone brings a new ticket.
async function checkReceipts(): Promise<void> {
  try {
    // Oldest go first, so tickets without a receipt would keep the others waiting.
    await getRepo().deleteTickets(ago(RECEIPTS_KEPT_MS))
    const tickets = await getRepo().takeTickets(ago(RECEIPT_AFTER_MS), RECEIPTS_PER_RUN)
    if (tickets.length) for (const t of await goneTickets(tickets)) await getRepo().deletePushDevice(t.token, t.sentAt)
  } catch (e) {
    logFailure('push receipts failed', e)
  }
}

// Sends what waits in the notifications table, oldest first, to browsers and to the app, each only when its key is set (or a
// sender is given). Claimed before sending, so a notification goes out at most once; what the time budget leaves waits for
// the next run.
export async function deliverPushes({ budgetMs = BUDGET_MS, send, sendApp }: { budgetMs?: number; send?: typeof sendPush; sendApp?: typeof sendExpo } = {}): Promise<void> {
  const toWeb = send ?? (pushPublicKey() ? sendPush : null)
  const toApp = sendApp ?? (appPushAvailable() ? sendExpo : null)
  if (!toWeb && !toApp) return
  const start = Date.now()
  let claimed: PendingPush[]
  do {
    claimed = await getRepo().claimPushes(BATCH, ago(MAX_AGE_MS))
    await Promise.all([
      ...(toWeb ? claimed.flatMap((n) => { const payload = payloadOf(n); return n.targets.map((t) => deliverOne(toWeb, t, payload)) }) : []),
      toApp && deliverToPhones(toApp, claimed),
    ])
  } while (claimed.length === BATCH && Date.now() - start < budgetMs)
  if (toApp) await checkReceipts()
}

// Call after a write that created notifications: sends once the response is out, so a slow push service never delays or
// fails the request. Whatever is missed (after() is best effort) goes with the next publishDue or the daily cron.
export function deliverSoon(): void {
  try {
    if (pushPublicKey() || appPushAvailable()) after(() => deliverPushes().catch((e: unknown) => { console.error('deliverPushes failed', e) }))
  } catch (e) {
    console.error('deliverSoon failed', e)
  }
}
