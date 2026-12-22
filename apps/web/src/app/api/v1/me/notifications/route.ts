import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireViewer } from '@/server/route'
import { pageNotifications } from '@/server/services/notifications'

const query = z.object({ page: optInt() })

export const GET = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await pageNotifications(me.id, readQuery(req, query).page))
})
