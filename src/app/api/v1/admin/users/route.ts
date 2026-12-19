import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, requireRole } from '@/server/route'
import { listUsers } from '@/server/services/admin'

const query = z.object({ q: z.string().optional(), role: z.enum(['reader', 'author', 'mod', 'admin']).optional(), page: optInt() })

export const GET = withRoute(async (req: Request) => {
  await requireRole('admin', 'mod')
  return json(await listUsers(readQuery(req, query)))
})
