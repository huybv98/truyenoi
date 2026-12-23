import { z } from 'zod'
import { claimStatusSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { listClaims } from '@/server/services/claims'

const query = z.object({ status: claimStatusSchema.optional(), page: optInt(), pageSize: optInt(1, 50) })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin')
  return json(await listClaims(readQuery(req, query)))
})
