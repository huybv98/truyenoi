import { noContent, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { requireViewer } from '@/server/route'
import { setBlocked } from '@/server/services/blocks'
import { notFound } from '@/server/services/shared'

type Ctx = { params: Promise<{ userId: string }> }

const set = (on: boolean) => withRoute(async (_req: Request, { params }: Ctx) => {
  const me = await requireViewer()
  await rateLimit(`block:${me.id}`, 30, 60)
  const { userId } = await params
  // No account id has other characters, and Postgres fails on some of them (a NUL byte).
  if (!/^[\w-]+$/.test(userId)) throw notFound('Không tìm thấy người dùng')
  await setBlocked(me.id, userId, on)
  return noContent()
})

export const PUT = set(true)
export const DELETE = set(false)
