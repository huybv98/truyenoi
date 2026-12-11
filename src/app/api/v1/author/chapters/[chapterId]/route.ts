import { chapterInputSchema } from '@/lib/api/schemas'
import { json, withRoute } from '@/server/http'
import { chapterIdParam, readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { getAuthorChapter, updateChapter } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }

export const GET = withRoute(async (_req: Request, { params }: Ctx) => json(await getAuthorChapter(chapterIdParam((await params).chapterId), await getViewer())))
export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  const patch = await readBody(req, chapterInputSchema.partial())
  return json(await updateChapter(chapterIdParam((await params).chapterId), await getViewer(), patch))
})
