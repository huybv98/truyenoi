import { z } from 'zod'
import { json, noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { createGenre, reorderGenres } from '@/server/services/genres'

// Types only: the service trims and gives the field message.
const created = z.object({ name: z.string() })
const order = z.object({ slugs: z.array(z.string()) })

export const POST = withRoute(async (req: Request) => {
  const me = await requireRole('admin')
  return json(await createGenre(me, (await readBody(req, created)).name), { status: 201 })
})

// The whole order in one request; a list that is not exactly the current genres is a 409 (someone changed them meanwhile).
export const PUT = withRoute(async (req: Request) => {
  const me = await requireRole('admin')
  await reorderGenres(me, (await readBody(req, order)).slugs)
  return noContent()
})
