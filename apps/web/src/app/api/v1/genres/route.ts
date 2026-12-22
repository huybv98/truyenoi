import { json, withRoute } from '@/server/http'
import { listGenres } from '@/server/services/stories'

export const GET = withRoute(async () => json(await listGenres()))
