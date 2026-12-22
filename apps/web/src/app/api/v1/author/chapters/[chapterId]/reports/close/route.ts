import { noContent, withRoute } from '@/server/http'
import { chapterIdParam } from '@/server/route'
import { getViewer } from '@/server/session'
import { closeChapterReports } from '@/server/services/chapter-reports'

// Added 2026-12-19: the owner marks the chapter fixed, closing every open report on it.
export const POST = withRoute(async (_req: Request, { params }: { params: Promise<{ chapterId: string }> }) => {
  await closeChapterReports(chapterIdParam((await params).chapterId), await getViewer())
  return noContent()
})
