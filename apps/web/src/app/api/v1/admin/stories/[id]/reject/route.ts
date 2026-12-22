import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { rejectStory } from '@/server/services/admin'

// Types only: the service trims the note and gives the field message, so every caller sees the same text.
const body = z.object({ note: z.string() })

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin', 'mod')
  const { note } = await readBody(req, body)
  await rejectStory((await params).id, note, me)
  return noContent()
})
