import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { readQuery, requireViewer } from '@/server/route'
import { getLibrary } from '@/server/services/library'

const query = z.object({ tab: z.enum(['reading', 'following']).default('reading') })

export const GET = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await getLibrary(me.id, readQuery(req, query).tab))
})
