import { z } from 'zod'
import { json, noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { deleteGenre, renameGenre } from '@/server/services/genres'

type Ctx = { params: Promise<{ slug: string }> }
const body = z.object({ name: z.string() })

export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  return json(await renameGenre(me, (await params).slug, (await readBody(req, body)).name))
})

export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  await deleteGenre(me, (await params).slug)
  return noContent()
})
