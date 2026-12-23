import { json, withRoute } from '@/server/http'
import { requireViewer } from '@/server/route'
import { countOwnStories } from '@/server/services/account'

export const GET = withRoute(async () => json({ stories: await countOwnStories((await requireViewer()).id) }))
