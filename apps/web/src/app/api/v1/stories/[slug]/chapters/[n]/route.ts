import { json, withRoute } from '@/server/http'
import { clientIp } from '@/server/rate-limit'
import { intParam, viewerId } from '@/server/route'
import { getChapter } from '@/server/services/chapters'
import { gateChapterRead } from '@/server/services/read-limit'
import { notFound } from '@/server/services/shared'

export const GET = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) => {
  const { slug, n } = await params
  const num = intParam(n)
  const me = await viewerId()
  await gateChapterRead(me ?? `ip:${clientIp(req.headers)}`, slug, num)
  const ch = await getChapter(slug, num, me)
  if (!ch) throw notFound('Không tìm thấy chương')
  return json(ch)
})
