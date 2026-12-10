import { json, withRoute } from '@/server/http'
import { requireRole } from '@/server/route'

export const GET = withRoute(async () => json(await requireRole('reader', 'author', 'mod', 'admin')))
