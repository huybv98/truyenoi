import { json, withRoute } from '@/server/http'
import { intParam, readerKey } from '@/server/route'
import { getChapterAudioWithNav } from '@/server/services/chapters'
import { gateChapterRead } from '@/server/services/read-limit'
import { notFound } from '@/server/services/shared'

export const GET = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) => {
  const { slug, n } = await params
  const num = intParam(n)
  await gateChapterRead(await readerKey(req.headers), slug, num)
  const audio = await getChapterAudioWithNav(slug, num)
  if (!audio) throw notFound('Chương này chưa có audio')
  return json(audio)
})
