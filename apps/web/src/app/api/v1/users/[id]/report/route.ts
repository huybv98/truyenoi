import { userReportInputSchema } from '@truyenoi/api/schemas'
import { noContent, withRoute } from '@/server/http'
import { limitReports } from '@/server/rate-limit'
import { readBody, requireViewer } from '@/server/route'
import { reportUser } from '@/server/services/reports'
import { notFound } from '@/server/services/shared'

// Added 2026-12-29: "Báo cáo người này". A second report by the same reader is a 204 too and changes nothing.
export const POST = withRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireViewer()
  await limitReports(me.id)
  const { id } = await params
  // No account id has other characters, and Postgres fails on some of them (a NUL byte).
  if (!/^[\w-]+$/.test(id)) throw notFound('Không tìm thấy người dùng')
  await reportUser(id, me, await readBody(req, userReportInputSchema))
  return noContent()
})
