import { z } from 'zod'
import { serverEnv } from '@/server/env'

const ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql'
const TTL_MS = 5 * 60_000
// No dimensions requested, so Cloudflare returns the day's total as one row (shape from its Workers for Platforms observability docs).
const QUERY = `query WorkerRequestsToday($accountTag: string!, $scriptName: string!, $start: Time!, $end: Time!) {
  viewer { accounts(filter: { accountTag: $accountTag }) {
    workersInvocationsAdaptive(limit: 1, filter: { scriptName: $scriptName, datetime_geq: $start, datetime_leq: $end }) { sum { requests } }
  } }
}`
// A GraphQL error comes back as 200 with data null, which fails this shape too.
const Reply = z.object({
  data: z.object({ viewer: z.object({ accounts: z.array(z.object({ workersInvocationsAdaptive: z.array(z.object({ sum: z.object({ requests: z.number() }) })) })) }) }),
})

let cached: { at: number; value: number } | undefined

async function fetchToday(cf: { accountId: string; apiToken: string; workerName: string }): Promise<number> {
  const now = new Date()
  // The Workers free plan resets its daily request limit at 00:00 UTC.
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { authorization: `Bearer ${cf.apiToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { accountTag: cf.accountId, scriptName: cf.workerName, start: start.toISOString(), end: now.toISOString() } }),
    // Presign waits on this; a slow analytics API must not hang uploads.
    signal: AbortSignal.timeout(5000),
  })
  const { data } = Reply.parse(await res.json())
  return data.viewer.accounts.flatMap((a) => a.workersInvocationsAdaptive).reduce((n, r) => n + r.sum.requests, 0)
}

// Requests to the media Worker so far today (UTC); 0 when Cloudflare is not configured. Cached 5 minutes; a failure keeps the last good value.
export async function workerRequestsToday(): Promise<number> {
  const cf = serverEnv().cloudflare
  if (!cf) return 0
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value
  try {
    cached = { at: Date.now(), value: await fetchToday(cf) }
  } catch (e) {
    // Keep the last good count (0 only if there never was one): 0 would hide a raised alert and never blocks uploads; retry after the TTL.
    console.error('[cloudflare] worker request count failed', e)
    cached = { at: Date.now(), value: cached?.value ?? 0 }
  }
  return cached.value
}
