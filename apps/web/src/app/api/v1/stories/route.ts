import { parseStoryQuery } from '@truyenoi/api/story-query'
import { json, withRoute } from '@/server/http'
import { queryStories } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export const GET = withRoute(async (req: Request) => {
  const q = parseStoryQuery(new URL(req.url).searchParams, 'strict')
  return json(await queryStories(q, (await getViewer())?.showAdult ?? false))
})
