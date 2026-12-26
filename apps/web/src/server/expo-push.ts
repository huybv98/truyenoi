import { z } from 'zod'
import { serverEnv } from '@/server/env'

export interface AppDevice { token: string; platform: 'android' | 'ios' }
export interface ExpoMessage { to: string; platform: AppDevice['platform']; body: string; tag: string; data: { id: string; href: string } }
export interface ExpoResult { token: string; ticket: string | null; gone: boolean }

export const RECEIPTS_KEPT_MS = 24 * 3600_000 // Expo deletes a receipt after this
const API = 'https://exp.host/--/api/v2/push'
const MAX_MESSAGES = 100 // Expo's limit for one request
const TTL_SEC = 86_400
const TIMEOUT_MS = 5_000

const Answer = z.object({ data: z.unknown().optional(), errors: z.array(z.object({ code: z.string(), details: z.unknown().optional() })).optional() })
// A ticket or a receipt. An odd one counts as failed; the others in the answer stay.
const Status = z.object({ status: z.string(), id: z.string().optional(), details: z.object({ error: z.string().optional() }).optional() }).catch({ status: 'unreadable' })
const Projects = z.record(z.string(), z.array(z.string()))
type Status = z.infer<typeof Status>

const isGone = (s: Status | undefined): boolean => s?.details?.error === 'DeviceNotRegistered'

// Only codes are logged, here and below: Expo's messages repeat the token, and a token lets others send to that phone.
function logErrors(all: Status[]): void {
  const codes = new Set(all.filter((s) => s.status !== 'ok' && !isGone(s)).map((s) => s.details?.error ?? s.status))
  if (codes.size) console.error('expo push failed', ...codes)
}

// The one place that talks to Expo. Never throws: `data` is missing when the request failed as a whole.
async function call(path: 'send' | 'getReceipts', body: unknown): Promise<{ data?: unknown; error?: { code: string; details?: unknown } }> {
  const { expoAccessToken } = serverEnv()
  if (!expoAccessToken) return {}
  let status: number | undefined
  try {
    const res = await fetch(`${API}/${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${expoAccessToken}`, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    status = res.status
    const { data, errors } = Answer.parse(await res.json())
    if (res.ok && !errors?.length) return { data }
    console.error('expo push failed', path, status, errors?.[0]?.code)
    return { error: errors?.[0] }
  } catch (e) {
    console.error('expo push failed', path, status, e instanceof Error ? e.name : typeof e)
    return {}
  }
}

const toExpo = ({ to, platform, body, tag, data }: ExpoMessage) => ({
  to, body, data, ttl: TTL_SEC, priority: 'high',
  // No collapseId on Android: there it is FCM's collapse key, at most four per phone, and more lose messages while the phone is off.
  ...(platform === 'android' ? { channelId: 'default', tag } : { collapseId: tag, sound: null }),
})

// Tickets come in the order of the messages.
function resultsOf(messages: ExpoMessage[], data: unknown): ExpoResult[] {
  const tickets = z.array(Status).catch([]).parse(data)
  logErrors(tickets)
  return messages.map(({ to }, i) => ({ token: to, ticket: tickets[i]?.status === 'ok' ? tickets[i].id ?? null : null, gone: isGone(tickets[i]) }))
}

async function sendBatch(messages: ExpoMessage[]): Promise<ExpoResult[]> {
  const { data, error } = await call('send', messages.map(toExpo))
  const projects = error?.code === 'PUSH_TOO_MANY_EXPERIENCE_IDS' ? Projects.safeParse(error.details).data : undefined
  if (!projects) return resultsOf(messages, data)
  // Anyone signed in can register a token of an Expo project of their own, and Expo then refuses the whole request. So once
  // more, one request per project it named: ours goes through, the foreign ones fail alone.
  return (await Promise.all(Object.values(projects).map(async (tokens) => {
    const own = messages.filter((m) => tokens.includes(m.to))
    return resultsOf(own, (await call('send', own.map(toExpo))).data)
  }))).flat()
}

// ticket: ask goneTickets about it 15 minutes later; null when the message was not accepted. gone: the app is no longer on that phone.
export async function sendExpo(messages: ExpoMessage[]): Promise<ExpoResult[]> {
  const batches = Array.from({ length: Math.ceil(messages.length / MAX_MESSAGES) }, (_, i) => messages.slice(i * MAX_MESSAGES, (i + 1) * MAX_MESSAGES))
  return (await Promise.all(batches.map(sendBatch))).flat()
}

// The tickets whose receipt says the app was gone from that phone; at most 1000. Expo leaves out receipts it does not have.
export async function goneTickets<T extends { id: string }>(tickets: T[]): Promise<T[]> {
  const receipts = z.record(z.string(), Status).catch({}).parse((await call('getReceipts', { ids: tickets.map((t) => t.id) })).data)
  logErrors(Object.values(receipts))
  return tickets.filter((t) => isGone(receipts[t.id]))
}
