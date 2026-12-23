import { json, withRoute } from '@/server/http'
import { readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { storyInputSchema } from '@truyenoi/api/schemas'
import { createStory } from '@/server/services/author'

export const POST = withRoute(async (req: Request) => {
  await requireAuthorRole()
  const input = await readBody(req, storyInputSchema)
  return json(await createStory(await getViewer(), input), { status: 201 })
})
