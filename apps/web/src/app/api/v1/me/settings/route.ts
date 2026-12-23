import { meSettingsSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { setShowAdult } from '@/server/services/users'

// Account settings (spec 2026-12-13-pwa-18). Kept apart from the reader settings sync, which gets its own endpoint.
export const PUT = withRoute(async (req: Request) => {
  const me = await requireViewer()
  const { showAdult } = await readBody(req, meSettingsSchema)
  return json(await setShowAdult(me, showAdult))
})
