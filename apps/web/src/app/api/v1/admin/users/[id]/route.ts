import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { updateUser } from '@/server/services/admin'

const body = z.object({
  role: z.enum(['reader', 'author', 'mod', 'admin']).optional(),
  imageQuotaBytes: z.number().int().min(0).nullable().optional(),
  audioQuotaBytes: z.number().int().min(0).nullable().optional(),
})

export const PATCH = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  return json(await updateUser((await params).id, await readBody(req, body), me))
})
