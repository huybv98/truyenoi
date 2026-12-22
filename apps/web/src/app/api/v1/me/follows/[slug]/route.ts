import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { setFollow } from '@/server/services/library'

type Ctx = { params: Promise<{ slug: string }> }

export const PUT = withRoute(async (_req: Request, { params }: Ctx) => json(await setFollow((await params).slug, await viewerId(), true)))
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => json(await setFollow((await params).slug, await viewerId(), false)))
