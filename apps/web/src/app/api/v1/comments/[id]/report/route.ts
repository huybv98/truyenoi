import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { reportComment } from '@/server/services/comments'

const REPORT_LIMIT = 10
const REPORT_WINDOW_SEC = 3600

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireViewer()
  await rateLimit(`report:${me.id}`, REPORT_LIMIT, REPORT_WINDOW_SEC)
  const { reason } = await readBody(req, z.object({ reason: z.string().min(1).max(500) }))
  await reportComment((await params).id, await viewerId(), reason)
  return noContent()
})
