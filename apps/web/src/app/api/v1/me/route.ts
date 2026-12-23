import { deleteAccountInputSchema, profileInputSchema } from '@truyenoi/api/schemas'
import { json, noContent, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { readBody, requireRole, requireViewer } from '@/server/route'
import { deleteAccount } from '@/server/services/account'
import { updateProfile } from '@/server/services/profile'

export const GET = withRoute(async () => json(await requireRole('reader', 'author', 'mod', 'admin')))

// Display name and avatar (added 2026-12-19); fields left out keep their value.
export const PATCH = withRoute(async (req: Request) => {
  const me = await requireViewer()
  return json(await updateProfile(me, await readBody(req, profileInputSchema)))
})

// Deletes the account for good (added 2026-12-23); the body repeats its email.
export const DELETE = withRoute(async (req: Request) => {
  const me = await requireViewer()
  await rateLimit(`delete-account:${me.id}`, 5, 3600)
  await deleteAccount(me, await readBody(req, deleteAccountInputSchema))
  return noContent()
})
