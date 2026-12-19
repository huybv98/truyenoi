import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { listReports } from '@/server/services/reports'

const query = z.object({ page: optInt(), pageSize: optInt(1, 50) })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin', 'mod')
  return json(await listReports(readQuery(req, query)))
})
