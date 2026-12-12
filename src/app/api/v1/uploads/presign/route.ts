import { z } from 'zod'
import { validateUpload } from '@/lib/upload'
import { AppError, json, withRoute } from '@/server/http'
import { isMockMode } from '@/server/repo'
import { readBody, requireAuthorRole } from '@/server/route'
import { getAdminOverview } from '@/server/services/admin'
import { getAuthorDashboard } from '@/server/services/author'
import { requireStoryAccess } from '@/server/services/shared'
import { assertUpload, presignUpload } from '@/server/services/uploads'

const body = z.object({ kind: z.enum(['cover', 'page', 'audio']), contentType: z.string(), sizeBytes: z.number().int().positive(), storyId: z.string().optional() })
const EXT = { cover: 'webp', page: 'webp', audio: 'mp3' }
const EXPIRES_SEC = 15 * 60

export const POST = withRoute(async (req: Request) => {
  const viewer = await requireAuthorRole()
  const input = await readBody(req, body)
  const story = input.storyId ? await requireStoryAccess(input.storyId, viewer) : null
  if ((await getAdminOverview()).storage.blocked.includes(input.kind)) throw new AppError('UPLOAD_BLOCKED', 503, 'Hệ thống tạm chặn tải lên loại tệp này, vui lòng thử lại sau')
  const key = `${input.kind}/${crypto.randomUUID()}.${EXT[input.kind]}`
  const expiresAt = new Date(Date.now() + EXPIRES_SEC * 1000).toISOString()
  if (!isMockMode()) return json({ uploadUrl: await presignUpload(viewer, story, key, input, EXPIRES_SEC), key, expiresAt })
  // Mock mode: the viewer's quota from the dashboard estimate, and a URL the mock-upload route accepts.
  const { image, audio } = await getAuthorDashboard(viewer)
  const quota = input.kind === 'audio' ? audio : image
  assertUpload(validateUpload(input.kind, input.contentType, input.sizeBytes, quota.limitBytes - quota.usedBytes))
  return json({ uploadUrl: `/api/v1/mock-upload/${key}`, key, expiresAt })
})
