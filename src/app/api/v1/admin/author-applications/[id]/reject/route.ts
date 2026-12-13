import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireRole } from '@/server/route'
import { rejectApplication } from '@/server/services/applications'

// Types only: the service trims the note and gives the field message.
const body = z.object({ note: z.string() })

export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireRole('admin')
  const { note } = await readBody(req, body)
  await rejectApplication((await params).id, note, me)
  return noContent()
})
