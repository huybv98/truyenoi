import { notifySettingsInputSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { getNotifySettings, saveNotifySettings } from '@/server/services/notify-settings'

export const GET = withRoute(async () => json(await getNotifySettings(await requireViewer())))

export const PUT = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await saveNotifySettings(me, await readBody(req, notifySettingsInputSchema)))
})
