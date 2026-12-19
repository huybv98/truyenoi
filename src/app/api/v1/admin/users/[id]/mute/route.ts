import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { unmuteUser } from '@/server/services/admin'

export const DELETE = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin', 'mod')
  await unmuteUser((await params).id, me)
  return noContent()
})
