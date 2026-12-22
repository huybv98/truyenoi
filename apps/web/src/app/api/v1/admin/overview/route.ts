import { json, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { getAdminOverview } from '@/server/services/admin'

export const GET = withRoute(async () => {
  await requireRole('admin')
  return json(await getAdminOverview())
})
