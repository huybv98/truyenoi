import { scheduleInputSchema } from '@truyenoi/api/schemas'
import { json, withRoute } from '@/server/http'
import { chapterIdParam, readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { scheduleChapter, unscheduleChapter } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }

export const POST = withRoute(async (req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  const { at } = await readBody(req, scheduleInputSchema)
  return json(await scheduleChapter(chapterIdParam((await params).chapterId), await getViewer(), at))
})
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  return json(await unscheduleChapter(chapterIdParam((await params).chapterId), await getViewer()))
})
