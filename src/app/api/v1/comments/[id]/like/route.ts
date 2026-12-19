import { json, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { requireViewer } from '@/server/route'
import { toggleLike } from '@/server/services/comments'

type Ctx = { params: Promise<{ id: string }> }

// Liking is cheap to spam (each toggle is a write); one shared budget covers like and unlike.
const LIKE_LIMIT = 60
const LIKE_WINDOW_SEC = 60

const toggle = (on: boolean) => withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireViewer()
  await rateLimit(`like:${me.id}`, LIKE_LIMIT, LIKE_WINDOW_SEC)
  return json(await toggleLike((await params).id, me.id, on))
})

export const PUT = toggle(true)
export const DELETE = toggle(false)
