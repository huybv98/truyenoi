import { chapterInputSchema } from '@/lib/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { getAuthorChapter, updateChapter } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }

export const GET = withRoute(async (_req: Request, { params }: Ctx) => json(await getAuthorChapter((await params).chapterId, await viewerId())))
export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  await requireViewer()
  const patch = await readBody(req, chapterInputSchema.partial())
  return json(await updateChapter((await params).chapterId, await viewerId(), patch))
})
