import { z } from 'zod'
import { noContent, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { saveProgress } from '@/server/services/library'

const body = z.object({ mode: z.enum(['read', 'listen']), n: z.number().int(), positionSec: z.number().min(0).optional(), offset: z.number().min(0).max(1).optional(), page: z.number().int().min(1).optional(), force: z.boolean().optional() })

export const PUT = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  await requireViewer()
  const input = await readBody(req, body)
  await saveProgress((await params).slug, await viewerId(), input)
  return noContent()
})
