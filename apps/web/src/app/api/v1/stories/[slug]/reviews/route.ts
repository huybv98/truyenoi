import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery, viewerId } from '@/server/route'
import { listReviews } from '@/server/services/reviews'
import { notFound } from '@/server/services/shared'

type Ctx = { params: Promise<{ slug: string }> }
const query = z.object({ page: optInt() })

export const GET = withRoute(async (req: Request, { params }: Ctx) => {
  const r = await listReviews((await params).slug, { ...readQuery(req, query), viewerId: await viewerId() })
  if (!r) throw notFound('Không tìm thấy truyện')
  return json(r)
})
