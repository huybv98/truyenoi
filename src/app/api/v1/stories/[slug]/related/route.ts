import { json, withRoute } from '@/server/http'
import { getRelated } from '@/server/services/stories'

export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => json(await getRelated((await params).slug)))
