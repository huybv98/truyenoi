import { json, withRoute } from '@/server/http'
import { viewerId } from '@/server/route'
import { publishChapter } from '@/server/services/author'

export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ chapterId: string }> }) => json(await publishChapter((await params).chapterId, await viewerId())))
