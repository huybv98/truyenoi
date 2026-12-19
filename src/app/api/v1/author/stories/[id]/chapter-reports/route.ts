import { json, withRoute } from '@/server/http'
import { getViewer } from '@/server/session'
import { listChapterReports } from '@/server/services/chapter-reports'

// Added 2026-12-19: open chapter error reports of the owner's story, latest first.
export const GET = withRoute(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => json(await listChapterReports((await params).id, await getViewer())))
