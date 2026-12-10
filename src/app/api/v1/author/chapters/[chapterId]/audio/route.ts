import { z } from 'zod'
import { json, noContent, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { removeChapterAudio, setChapterAudio } from '@/server/services/author'

type Ctx = { params: Promise<{ chapterId: string }> }
const body = z.object({ key: z.string().min(1), durationSec: z.number().min(0), sizeBytes: z.number().int().min(0) })

export const PUT = withRoute(async (req: Request, { params }: Ctx) => {
  await requireViewer()
  const input = await readBody(req, body)
  return json(await setChapterAudio((await params).chapterId, await viewerId(), input))
})
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await removeChapterAudio((await params).chapterId, await viewerId())
  return noContent()
})
