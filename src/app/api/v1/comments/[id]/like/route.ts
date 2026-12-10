import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { toggleLike } from '@/server/services/comments'

type Ctx = { params: Promise<{ id: string }> }

export const PUT = withRoute(async (_req: Request, { params }: Ctx) => json(await toggleLike((await params).id, await viewerId(), true)))
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => json(await toggleLike((await params).id, await viewerId(), false)))
