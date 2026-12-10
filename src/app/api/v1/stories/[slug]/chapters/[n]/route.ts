import { json, withRoute } from '@/server/http'
import { intParam } from '@/server/route'
import { getChapter } from '@/server/services/chapters'
import { notFound } from '@/server/services/shared'

export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) => {
  const { slug, n } = await params
  const ch = await getChapter(slug, intParam(n))
  if (!ch) throw notFound('Không tìm thấy chương')
  return json(ch)
})
