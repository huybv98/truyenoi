import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { readBody, requireViewer } from '@/server/route'
import { submitClaim } from '@/server/services/claims'

// Same budget as posting comments.
const CLAIM_LIMIT = 5
const CLAIM_WINDOW_SEC = 60
// Types only: lengths, the email and the link are checked by the service, so the form and the API give the same field messages.
const body = z.object({ name: z.string(), email: z.string(), description: z.string(), evidenceUrl: z.string().nullable().optional(), confirm: z.boolean() })

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const me = await requireViewer()
  await rateLimit(`copyright-claim:${me.id}`, CLAIM_LIMIT, CLAIM_WINDOW_SEC)
  return json(await submitClaim((await params).slug, me, await readBody(req, body)), { status: 201 })
})
