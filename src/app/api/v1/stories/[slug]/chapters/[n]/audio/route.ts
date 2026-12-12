import { json, withRoute } from '@/server/http'
import { intParam } from '@/server/route'
import { getChapterAudio } from '@/server/services/chapters'
import { notFound } from '@/server/services/shared'

export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) => {
  const { slug, n } = await params
  const audio = await getChapterAudio(slug, intParam(n))
  if (!audio) throw notFound('Chương này chưa có audio')
  return json(audio)
})
