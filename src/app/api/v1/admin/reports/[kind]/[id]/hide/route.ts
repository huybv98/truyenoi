import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { hideReported } from '@/server/services/reports'
import { reportItem, type ItemCtx } from '../item'

const body = z.object({ mute: z.boolean().optional() })

export const POST = withRoute(async (req: Request, ctx: ItemCtx) => {
  const me = await requireRole('admin', 'mod')
  const { mute } = await readBody(req, body)
  const { kind, id } = await reportItem(ctx)
  await hideReported(kind, id, mute ?? false, me)
  return noContent()
})
