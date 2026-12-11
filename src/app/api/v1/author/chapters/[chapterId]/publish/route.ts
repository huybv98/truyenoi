import { json, withRoute } from '@/server/http'
import { getViewer } from '@/server/session'
import { publishChapter } from '@/server/services/author'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ chapterId: string }> }) => json(await publishChapter((await params).chapterId, await getViewer())))
