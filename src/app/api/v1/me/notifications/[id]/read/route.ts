import { noContent, withRoute } from '@/server/http'
import { requireViewer } from '@/server/route'
import { markNotificationRead } from '@/server/services/notifications'

// Idempotent; no rate limit, like PUT /me/progress.
export const PUT = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireViewer()
  await markNotificationRead(me.id, (await params).id)
  return noContent()
})
