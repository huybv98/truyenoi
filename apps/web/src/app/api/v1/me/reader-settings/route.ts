import { readerSettingsSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { saveReaderSettings } from '@/server/services/users'

// Reader settings sync (spec 2026-12-13-dong-bo-cai-dat-doc). Answers with what is stored, which is not the body when a newer copy won.
export const PUT = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await saveReaderSettings(me, await readBody(req, readerSettingsSchema)))
})
