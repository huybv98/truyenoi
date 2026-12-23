import { z } from 'zod'
import { moderationSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { listModerationStories } from '@/server/services/admin'

const query = z.object({ moderation: moderationSchema.optional(), page: optInt(), pageSize: optInt(1, 50) })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin', 'mod')
  return json(await listModerationStories(readQuery(req, query)))
})
