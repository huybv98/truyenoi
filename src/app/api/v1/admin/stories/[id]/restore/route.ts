import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { restoreTakenDown } from '@/server/services/admin-stories'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  await restoreTakenDown((await params).id, me)
  return noContent()
})
