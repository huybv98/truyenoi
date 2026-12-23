import { pushEndpointSchema, pushSubscriptionSchema } from '@truyenoi/api/schemas'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { deletePush, savePush } from '@/server/services/notify-settings'
import { viewerSessionId } from '@/server/session'

export const PUT = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await savePush(me, await viewerSessionId(), await readBody(req, pushSubscriptionSchema))
  return noContent()
})

export const DELETE = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await deletePush(me, (await readBody(req, pushEndpointSchema)).endpoint)
  return noContent()
})
