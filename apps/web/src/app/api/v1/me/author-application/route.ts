import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { readBody, requireViewer } from '@/server/route'
import { getMyApplication, submitApplication } from '@/server/services/applications'

// Same budget as posting comments.
const APPLY_LIMIT = 5
const APPLY_WINDOW_SEC = 60
// Types only: lengths and the URL are checked by the service, so the form and the API give the same field messages.
const body = z.object({ penName: z.string(), intro: z.string(), sampleUrl: z.string().nullable().optional() })

export const GET = withRoute(async () => json(await getMyApplication(await requireViewer())))

export const POST = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await rateLimit(`author-application:${me.id}`, APPLY_LIMIT, APPLY_WINDOW_SEC)
  return json(await submitApplication(me, await readBody(req, body)), { status: 201 })
})
