import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { reportKindSchema } from '@truyenoi/api/schemas'
import { listReports } from '@/server/services/reports'

// kinds: comma-separated, e.g. comment,review,chapter,story,user. Omitted: comment and review only, as before the other kinds existed.
const query = z.object({ page: optInt(), pageSize: optInt(1, 50), kinds: z.string().transform((s) => s.split(',')).pipe(z.array(reportKindSchema).min(1)).optional() })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin', 'mod')
  return json(await listReports(readQuery(req, query)))
})
