import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, viewerId } from '@/server/route'
import { reportComment } from '@/server/services/comments'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { reason } = await readBody(req, z.object({ reason: z.string() }))
  await reportComment((await params).id, await viewerId(), reason)
  return noContent()
})
