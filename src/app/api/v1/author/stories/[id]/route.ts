import { storyInputSchema } from '@/lib/api/schemas'
import { json, withRoute } from '@/server/http'
import { readBody, requireViewer } from '@/server/route'
import { getViewer } from '@/server/session'
import { getAuthorStory, updateStory } from '@/server/services/author'

type Ctx = { params: Promise<{ id: string }> }

export const GET = withRoute(async (_req: Request, { params }: Ctx) => json(await getAuthorStory((await params).id, await getViewer())))
export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  await requireViewer()
  const patch = await readBody(req, storyInputSchema.partial())
  return json(await updateStory((await params).id, await getViewer(), patch))
})
