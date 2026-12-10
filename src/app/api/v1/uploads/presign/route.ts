import { z } from 'zod'
import { validateUpload } from '@/lib/upload'
import { AppError, json, withRoute } from '@/server/http'
import { readBody, requireViewer, viewerId } from '@/server/route'
import { getAuthorDashboard } from '@/server/services/author'

const body = z.object({ kind: z.enum(['cover', 'page', 'audio']), contentType: z.string(), sizeBytes: z.number().int().positive(), storyId: z.string().optional() })
const EXT = { cover: 'webp', page: 'webp', audio: 'mp3' }
const EXPIRES_MS = 15 * 60 * 1000

export const POST = withRoute(async (req: Request) => {
  await requireViewer()
  const input = await readBody(req, body)
  // The dashboard call also enforces the author role and gives the remaining quota per kind.
  const { image, audio } = await getAuthorDashboard(await viewerId())
  const quota = input.kind === 'audio' ? audio : image
  const check = validateUpload(input.kind, input.contentType, input.sizeBytes, quota.limitBytes - quota.usedBytes)
  // Oversize files share the 413 code with quota overrun (API spec section 2); only a wrong type is a validation error.
  if (!check.ok) throw check.reason === 'type' ? new AppError('VALIDATION_ERROR', 400, check.message) : new AppError('QUOTA_EXCEEDED', 413, check.message)
  const key = `${input.kind}/${crypto.randomUUID()}.${EXT[input.kind]}`
  return json({ uploadUrl: `/api/v1/mock-upload/${key}`, key, expiresAt: new Date(Date.now() + EXPIRES_MS).toISOString() })
})
