import { storyInputSchema } from '@truyenoi/api/schemas'
import { json, noContent, withRoute } from '@/server/http'
import { readBody, requireAuthorRole } from '@/server/route'
import { getViewer } from '@/server/session'
import { deleteAuthorStory, getAuthorStory, updateStory } from '@/server/services/author'

type Ctx = { params: Promise<{ id: string }> }

export const GET = withRoute(async (_req: Request, { params }: Ctx) => json(await getAuthorStory((await params).id, await getViewer())))
export const PATCH = withRoute(async (req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  const patch = await readBody(req, storyInputSchema.partial())
  return json(await updateStory((await params).id, await getViewer(), patch))
})
// The owner deletes their story (added 2026-12-19); the confirm-by-title step is the client's.
export const DELETE = withRoute(async (_req: Request, { params }: Ctx) => {
  await requireAuthorRole()
  await deleteAuthorStory((await params).id, await getViewer())
  return noContent()
})
