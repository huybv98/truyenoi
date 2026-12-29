import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { limitReports } from '@/server/rate-limit'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { reportComment } from '@/server/services/comments'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireViewer()
  await limitReports(me.id)
  const { reason } = await readBody(req, z.object({ reason: z.string().min(1).max(500) }))
  await reportComment((await params).id, await viewerId(), reason)
  return noContent()
})
