import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { reportComment } from '@/server/services/comments'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireViewer()
  const { reason } = await readBody(req, z.object({ reason: z.string().min(1).max(500) }))
  await reportComment((await params).id, await viewerId(), reason)
  return noContent()
})
