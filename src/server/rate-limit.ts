import { AppError } from '@/server/http'
import { getRepo, isMockMode } from '@/server/repo'

// Per-user fixed windows in the rate_limits table: serverless instances share no memory.
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<void> {
  // Mock mode (e2e, the mock deploy) has no database and is never throttled.
  if (isMockMode()) return
  if ((await getRepo().hitRateLimit(key, windowSec, new Date().toISOString())) > limit) {
    throw new AppError('RATE_LIMITED', 429, 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút')
  }
}
