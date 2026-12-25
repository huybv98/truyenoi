import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { optInt, readBody, readQuery, viewerId, requireViewer } from '@/server/route'
import { addComment, listCommentsWithCount } from '@/server/services/comments'
import { notFound } from '@/server/services/shared'

type Ctx = { params: Promise<{ slug: string }> }
const COMMENT_LIMIT = 5
const COMMENT_WINDOW_SEC = 60
const query = z.object({ chapter: optInt(), sort: z.enum(['new', 'top']).optional(), page: optInt() })
const body = z.object({ body: z.string().min(1).max(2000), chapterN: z.number().int().optional(), parentId: z.string().optional() })

export const GET = withRoute(async (req: Request, { params }: Ctx) => {
  const r = await listCommentsWithCount((await params).slug, { ...readQuery(req, query), viewerId: await viewerId() })
  if (!r) throw notFound('Không tìm thấy truyện')
  return json(r)
})

export const POST = withRoute(async (req: Request, { params }: Ctx) => {
  const me = await requireViewer()
  await rateLimit(`comment:${me.id}`, COMMENT_LIMIT, COMMENT_WINDOW_SEC)
  const input = await readBody(req, body)
  return json(await addComment((await params).slug, await viewerId(), input), { status: 201 })
})
