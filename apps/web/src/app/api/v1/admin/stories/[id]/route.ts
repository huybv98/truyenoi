import { z } from 'zod'
import { uploadKeySchema } from '@truyenoi/api/schemas'
import { json, noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { deleteStory } from '@/server/services/admin'
import { setStoryFlags } from '@/server/services/admin-stories'

type Ctx = { params: Promise<{ id: string }> }
const flags = z.object({ editorPick: z.boolean().optional(), bannerKey: uploadKeySchema('banner').nullable().optional() })

export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  return json(await setStoryFlags((await params).id, await readBody(req, flags), me))
})

export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireRole('admin')
  await deleteStory((await params).id, me)
  return noContent()
})
