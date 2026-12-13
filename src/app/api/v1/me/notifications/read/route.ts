import { noContent, withRoute } from '@/server/http'
import { requireViewer } from '@/server/route'
import { markAllNotificationsRead } from '@/server/services/notifications'

export const PUT = withRoute(async () => {
  const me = await requireViewer()
  await markAllNotificationsRead(me.id)
  return noContent()
})
