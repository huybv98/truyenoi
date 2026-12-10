import { noContent, withRoute } from '@/server/http'
import { requireRole, viewerId } from '@/server/route'
import { deleteStory } from '@/server/services/admin'

export const DELETE = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireRole('admin')
  await deleteStory((await params).id, await viewerId())
  return noContent()
})
