import { pushDeviceSchema, pushTokenSchema } from '@truyenoi/api/schemas'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { deletePushDevice, savePushDevice } from '@/server/services/notify-settings'
import { viewerSessionId } from '@/server/session'

export const PUT = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await savePushDevice(me, await viewerSessionId(), await readBody(req, pushDeviceSchema))
  return noContent()
})

export const DELETE = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await deletePushDevice(me, (await readBody(req, pushTokenSchema)).token)
  return noContent()
})
