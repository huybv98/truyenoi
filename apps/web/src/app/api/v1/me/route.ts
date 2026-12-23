import { profileInputSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireRole, requireViewer } from '@/server/route'
import { updateProfile } from '@/server/services/profile'

export const GET = withRoute(async () => json(await requireRole('reader', 'author', 'mod', 'admin')))

// Display name and avatar (added 2026-12-19); fields left out keep their value.
export const PATCH = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await updateProfile(me, await readBody(req, profileInputSchema)))
})
