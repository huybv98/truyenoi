import { chapterInputSchema } from '@truyenoi/api/schemas'
import { json, noContent, withRoute } from '@/server/http'
import { chapterIdParam, readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { deleteAuthorChapter, getAuthorChapter, updateChapter } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }

export const GET = withRoute(async (_req: Request, { params }: Ctx) => json(await getAuthorChapter(chapterIdParam((await params).chapterId), await getViewer())))
export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  const patch = await readBody(req, chapterInputSchema.partial())
  return json(await updateChapter(chapterIdParam((await params).chapterId), await getViewer(), patch))
})
// Added 2026-12-19: chapterCount is recomputed and the chapter's new-chapter notifications go with it.
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  await deleteAuthorChapter(chapterIdParam((await params).chapterId), await getViewer())
  return noContent()
})
