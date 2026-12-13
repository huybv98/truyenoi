import { json, withRoute } from '@/server/http'
import { getRelated } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) =>
  json(await getRelated((await params).slug, (await getViewer())?.showAdult ?? false)))
