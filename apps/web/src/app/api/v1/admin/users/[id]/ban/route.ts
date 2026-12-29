import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { banUser, unbanUser } from '@/server/services/admin'

type Ctx = { params: Promise<{ id: string }> }

export const PUT = withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  await banUser((await params).id, me)
  return noContent()
})

export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  await unbanUser((await params).id, me)
  return noContent()
})
