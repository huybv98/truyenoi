import { after } from 'next/server'
import { noticeText } from '@/lib/notice-text'
import { serverEnv } from '@/server/env'
import { goneTokens, sendExpo } from '@/server/expo-push'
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

// Same tag replaces: ten chapters of one story in a row leave one notification. The id says nothing about the story.
const tagOf = (n: PendingPush) => (n.kind === 'new_chapter' && n.storyId ? `story:${n.storyId}` : `notice:${n.id}`)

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

async function dropPhones(tokens: string[]): Promise<void> {
  for (const token of new Set(tokens)) await getRepo().deletePushDevice(token)
}

async function deliverToPhones(send: typeof sendExpo, claimed: PendingPush[]): Promise<void> {
  try {
    const sent = await send(claimed.flatMap((n) => {
      const { text, publicHref } = noticeText(n)
      return n.devices.map((d) => ({ to: d.token, platform: d.platform, body: text, tag: tagOf(n), data: { id: n.id, href: publicHref } }))
    }))
    await getRepo().saveTickets(sent.flatMap(({ ticket, token }) => (ticket ? [{ id: ticket, token }] : [])), new Date().toISOString())
    await dropPhones(sent.filter((r) => r.gone).map((r) => r.token))
  } catch (e) {
    logFailure('app push failed', e)
  }
}

// Most phones that removed the app show up only here, not when a message is sent. Taken before asking: a lost answer costs
// nothing, the next message to that phone brings a new ticket.
async function checkReceipts(): Promise<void> {
  try {
    const tickets = await getRepo().takeTickets(new Date(Date.now() - RECEIPT_AFTER_MS).toISOString(), RECEIPTS_PER_RUN)
    if (tickets.length) await dropPhones(await goneTokens(tickets))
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
    claimed = await getRepo().claimPushes(BATCH, new Date(Date.now() - MAX_AGE_MS).toISOString())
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
