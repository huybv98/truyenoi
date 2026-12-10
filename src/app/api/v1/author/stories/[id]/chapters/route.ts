import { chapterInputSchema } from '@/lib/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { createChapter } from '@/server/services/author'

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireViewer()
  const input = await readBody(req, chapterInputSchema)
  return json(await createChapter((await params).id, await viewerId(), input), { status: 201 })
})
