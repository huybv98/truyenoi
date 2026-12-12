import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { getHomeFeed } from '@/server/services/home'

export const GET = withRoute(async () => json(await getHomeFeed(await viewerId())))
