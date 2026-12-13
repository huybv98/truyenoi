import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { dismissClaim } from '@/server/services/claims'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await dismissClaim((await params).id, await requireRole('admin'))
  return noContent()
})
