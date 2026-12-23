import { z } from 'zod'
import { chapterInputSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { optInt, readBody, readQuery, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { createChapter, listAuthorChapters } from '@/server/services/author'

const listQuery = z.object({ status: z.enum(['draft', 'published', 'scheduled']).optional(), page: optInt() })

export const GET = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireAuthorRole()
  return json(await listAuthorChapters((await params).id, me, readQuery(req, listQuery)))
})

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAuthorRole()
  const input = await readBody(req, chapterInputSchema)
  return json(await createChapter((await params).id, await getViewer(), input), { status: 201 })
})
