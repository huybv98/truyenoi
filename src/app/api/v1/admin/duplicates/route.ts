import { json, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'
import { listDuplicates } from '@/server/services/admin'

export const GET = withRoute(async () => {
  await requireRole('mod', 'admin')
  return json(await listDuplicates())
})
