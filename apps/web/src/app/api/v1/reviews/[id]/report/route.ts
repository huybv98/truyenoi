import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { limitReports } from '@/server/rate-limit'
import { readBody, requireViewer } from '@/server/route'
import { reportReview } from '@/server/services/reviews'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireViewer()
  await limitReports(me.id)
  const { reason } = await readBody(req, z.object({ reason: z.string().min(1).max(500) }))
  await reportReview((await params).id, me.id, reason)
  return noContent()
})
