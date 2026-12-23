import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { listBlocked } from '@/server/services/blocks'

export const GET = withRoute(async () => json(await listBlocked(await viewerId())))
