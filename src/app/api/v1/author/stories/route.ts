import { json, withRoute } from '@/server/http'
import { readBody, viewerId } from '@/server/route'
import { storyInputSchema } from '@/lib/api/schemas'
import { createStory } from '@/server/services/author'

export const POST = withRoute(async (req: Request) => {
  const input = await readBody(req, storyInputSchema)
  return json(await createStory(await viewerId(), input), { status: 201 })
})
