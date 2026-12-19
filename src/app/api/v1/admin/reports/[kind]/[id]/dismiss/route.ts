import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { dismissReports } from '@/server/services/reports'
import { reportItem, type ItemCtx } from '../item'

export const POST = withRoute(async (_req: Request, ctx: ItemCtx) => {
  const me = await requireRole('admin', 'mod')
  const { kind, id } = await reportItem(ctx)
  await dismissReports(kind, id, me)
  return noContent()
})
