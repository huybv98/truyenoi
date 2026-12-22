import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { mergeStory } from '@/server/services/admin'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  const { intoId } = await readBody(req, z.object({ intoId: z.string().min(1) }))
  await mergeStory((await params).id, intoId, me)
  return noContent()
})
