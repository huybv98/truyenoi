import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { approveStory } from '@/server/services/admin'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  await approveStory((await params).id, me)
  return noContent()
})
