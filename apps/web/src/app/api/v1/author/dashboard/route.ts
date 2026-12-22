import { json, withRoute } from '@/server/http'
import { requireAuthorRole } from '@/server/route'
import { getAuthorDashboard } from '@/server/services/author'

export const GET = withRoute(async () => json(await getAuthorDashboard(await requireAuthorRole())))
