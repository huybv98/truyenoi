import type { ReportKind } from '@truyenoi/api/types'
import { reportKindSchema } from '@truyenoi/api/schemas'
import { AppError } from '@/server/http'

export type ItemCtx = { params: Promise<{ kind: string; id: string }> }

// An unknown kind is a path that names nothing, so 404 like an unknown id.
export async function reportItem({ params }: ItemCtx): Promise<{ kind: ReportKind; id: string }> {
  const { kind, id } = await params
  const k = reportKindSchema.safeParse(kind)
  if (!k.success) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy nội dung')
  return { kind: k.data, id }
}
