import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { optInt, readQuery } from '@/server/route'
import { listChapters } from '@/server/services/chapters'
import { notFound } from '@/server/services/shared'

const query = z.object({ q: z.string().optional(), sort: z.enum(['asc', 'desc']).optional(), page: optInt(), pageSize: optInt(1, 100) })

export const GET = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const r = await listChapters((await params).slug, readQuery(req, query))
  if (!r) throw notFound('Không tìm thấy truyện')
  return json(r)
})
