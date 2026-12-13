import { json, withRoute } from '@/server/http'
import { getHomeFeed } from '@/server/services/home'
import { getViewer } from '@/server/session'

export const GET = withRoute(async () => {
  const me = await getViewer()
  return json(await getHomeFeed(me?.id ?? null, me?.showAdult ?? false))
})
