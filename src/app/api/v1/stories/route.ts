import { parseStoryQuery } from '@/lib/story-query'
import { json, withRoute } from '@/server/http'
import { queryStories } from '@/server/services/stories'

export const GET = withRoute(async (req: Request) => json(await queryStories(parseStoryQuery(new URL(req.url).searchParams, 'strict'))))
