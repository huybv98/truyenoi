import { chapterInputSchema } from '@/lib/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { createChapter } from '@/server/services/author'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAuthorRole()
  const input = await readBody(req, chapterInputSchema)
  return json(await createChapter((await params).id, await getViewer(), input), { status: 201 })
})
