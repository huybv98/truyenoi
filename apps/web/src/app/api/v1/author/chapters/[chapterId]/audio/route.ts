import { z } from 'zod'
import { uploadKeySchema } from '@truyenoi/api/schemas'
import { json, noContent, withRoute } from '@/server/http'
import { chapterIdParam, readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { removeChapterAudio, setChapterAudio } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }
const body = z.object({ key: uploadKeySchema('audio'), durationSec: z.number().min(0), sizeBytes: z.number().int().min(0) })

export const PUT = withRoute(async (req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  const input = await readBody(req, body)
  return json(await setChapterAudio(chapterIdParam((await params).chapterId), await getViewer(), input))
})
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await removeChapterAudio(chapterIdParam((await params).chapterId), await getViewer())
  return noContent()
})
