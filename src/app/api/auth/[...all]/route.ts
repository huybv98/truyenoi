import { AppError, errorResponse } from '@/server/http'
import { isMockMode } from '@/server/repo'

// Mock mode has no auth backend (login is the mock_role cookie), so Better Auth is never loaded there.
// toNextJsHandler(auth) in better-auth 1.7 is auth.handler for each method; calling it directly keeps the import lazy.
async function handle(req: Request): Promise<Response> {
  if (isMockMode()) return errorResponse(new AppError('NOT_FOUND', 404, 'Không tìm thấy nội dung'))
  const { getAuth } = await import('@/server/auth')
  return getAuth().handler(req)
}

export { handle as GET, handle as POST }
