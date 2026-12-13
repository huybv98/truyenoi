import { z } from 'zod'
import { json, noContent, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { deleteReview, saveReview } from '@/server/services/reviews'

type Ctx = { params: Promise<{ slug: string }> }
// Same budget as posting comments.
const REVIEW_LIMIT = 5
const REVIEW_WINDOW_SEC = 60
// Types only: the 1–5 range and the trimmed body length are checked by the service, so every caller gets the same field messages.
const body = z.object({ stars: z.number(), body: z.string().optional() })

export const PUT = withRoute(async (req: Request, { params }: Ctx) => {
  const me = await requireViewer()
  await rateLimit(`review:${me.id}`, REVIEW_LIMIT, REVIEW_WINDOW_SEC)
  const input = await readBody(req, body)
  return json(await saveReview((await params).slug, me.id, input))
})

export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await deleteReview((await params).slug, await viewerId())
  return noContent()
})
