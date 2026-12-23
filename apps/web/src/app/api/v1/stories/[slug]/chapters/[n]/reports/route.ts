import { chapterReportInputSchema } from '@truyenoi/api/schemas'
import { noContent, withRoute } from '@/server/http'
import { intParam, readBody, requireViewer } from '@/server/route'
import { reportChapter } from '@/server/services/chapter-reports'

// Added 2026-12-19: "Báo lỗi chương". 409 while this reader's earlier report on the chapter is still open.
export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) => {
  const { slug, n } = await params
  // Signed-in check first, so a guest gets 401 rather than a body error.
  const viewer = await requireViewer()
  await reportChapter(slug, intParam(n), viewer, await readBody(req, chapterReportInputSchema))
  return noContent()
})
