import { z } from 'zod'
import { moderationSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { listAuthorApplications } from '@/server/services/applications'

const query = z.object({ status: moderationSchema.optional(), page: optInt(), pageSize: optInt(1, 50) })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin')
  return json(await listAuthorApplications(readQuery(req, query)))
})
