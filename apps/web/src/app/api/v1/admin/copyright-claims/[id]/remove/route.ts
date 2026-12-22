import { noContent, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { removeClaimedStory } from '@/server/services/claims'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await removeClaimedStory((await params).id, await requireRole('admin'))
  return noContent()
})
