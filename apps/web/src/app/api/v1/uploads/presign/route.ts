import { z } from 'zod'
import { validateUpload } from '@/lib/upload'
import { AppError, json, withRoute } from '@/server/http'
import { rateLimit } from '@/server/rate-limit'
import { isMockMode } from '@/server/repo'
import { readBody, requireViewer } from '@/server/route'
import { requireStoryAccess } from '@/server/services/shared'
import { assertUpload, payerFor, presignUpload } from '@/server/services/uploads'
import { authorQuotas, storageUsage } from '@/server/services/usage'

const body = z.object({ kind: z.enum(['cover', 'page', 'audio', 'banner', 'avatar']), contentType: z.string(), sizeBytes: z.number().int().positive(), storyId: z.string().optional() })
const EXT = { cover: 'webp', page: 'webp', audio: 'mp3', banner: 'webp', avatar: 'webp' }
const EXPIRES_SEC = 15 * 60
// Generous: a comic chapter presigns one URL per page.
const PRESIGN_LIMIT = 120
const PRESIGN_WINDOW_SEC = 60

export const POST = withRoute(async (req: Request) => {
  const viewer = await requireViewer()
  // Anyone signed in may upload their own avatar; every other kind is the author area's. The role is checked before the body
  // is validated, so a reader sending junk gets 403 as on every author route.
  const raw = await readBody(req, z.unknown())
  const isAvatar = typeof raw === 'object' && raw !== null && 'kind' in raw && raw.kind === 'avatar'
  if (!isAvatar && viewer.role !== 'author' && viewer.role !== 'admin') throw new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
  await rateLimit(`presign:${viewer.id}`, PRESIGN_LIMIT, PRESIGN_WINDOW_SEC)
  const input = body.parse(raw)
  // Banners are set by admins for a story's place on the home carousel; the story's owner pays, as for any file of the story.
  if (input.kind === 'banner' && viewer.role !== 'admin') throw new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
  if (input.kind === 'banner' && !input.storyId) throw new AppError('VALIDATION_ERROR', 400, 'Dữ liệu không hợp lệ', { storyId: 'Banner phải thuộc một truyện' })
  // An avatar is the uploader's own, never a story's.
  const story = input.storyId && input.kind !== 'avatar' ? await requireStoryAccess(input.storyId, viewer) : null
  if ((await storageUsage()).blocked.includes(input.kind)) throw new AppError('UPLOAD_BLOCKED', 503, 'Hệ thống tạm chặn tải lên loại tệp này, vui lòng thử lại sau')
  const key = `${input.kind}/${crypto.randomUUID()}.${EXT[input.kind]}`
  const expiresAt = new Date(Date.now() + EXPIRES_SEC * 1000).toISOString()
  if (!isMockMode()) return json({ uploadUrl: await presignUpload(viewer, story, key, input, EXPIRES_SEC), key, expiresAt })
  // Mock mode: the payer's quota from the mock usage estimate (as the backend path), and a URL the mock-upload route accepts.
  const { image, audio } = await authorQuotas(payerFor(story, viewer))
  const quota = input.kind === 'audio' ? audio : image
  assertUpload(validateUpload(input.kind, input.contentType, input.sizeBytes, input.kind === 'avatar' ? Number.POSITIVE_INFINITY : quota.limitBytes - quota.usedBytes))
  return json({ uploadUrl: `/api/v1/mock-upload/${key}`, key, expiresAt })
})
