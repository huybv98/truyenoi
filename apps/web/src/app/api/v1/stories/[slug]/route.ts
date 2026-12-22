import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { notFound } from '@/server/services/shared'
import { getStory } from '@/server/services/stories'

export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const story = await getStory((await params).slug, await viewerId())
  if (!story) throw notFound('Không tìm thấy truyện')
  return json(story)
})
