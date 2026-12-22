import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { approveApplication } from '@/server/services/applications'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  await approveApplication((await params).id, me)
  return noContent()
})
