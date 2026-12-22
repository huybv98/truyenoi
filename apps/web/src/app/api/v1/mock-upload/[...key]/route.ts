import { AppError, noContent, withRoute } from '@/server/http'
import { isMockMode } from '@/server/repo'

// Mock only: stands in for the storage worker. The body is never read.
export const PUT = withRoute(async () => {
  if (!isMockMode()) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy nội dung')
  return noContent()
})
