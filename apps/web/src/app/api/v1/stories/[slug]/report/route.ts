import { storyReportInputSchema } from '@truyenoi/api/schemas'
import { noContent, withRoute } from '@/server/http'
import { limitReports } from '@/server/rate-limit'
import { readBody, requireViewer } from '@/server/route'
import { reportStory } from '@/server/services/reports'

// Added 2026-12-29: "Báo cáo truyện". A second report by the same reader is a 204 too and changes nothing.
export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const me = await requireViewer()
  await limitReports(me.id)
  await reportStory((await params).slug, me, await readBody(req, storyReportInputSchema))
  return noContent()
})
