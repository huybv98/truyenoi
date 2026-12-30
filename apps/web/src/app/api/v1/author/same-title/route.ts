import { z } from 'zod'
import { json, withRoute } from '@/server/http'
import { readQuery, requireAuthorRole } from '@/server/route'
import { findSameTitle } from '@/server/services/author'
import { getViewer } from '@/server/session'

// Asked by the form before it creates a story (added 2026-12-30); a match only warns.
export const GET = withRoute(async (req: Request) => {
  await requireAuthorRole()
  return json(await findSameTitle(await getViewer(), readQuery(req, z.object({ title: z.string(), type: z.enum(['text', 'comic']) }))))
})
