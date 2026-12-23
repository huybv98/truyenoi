// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { AppError } from '@truyenoi/api/errors'

const limit = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/server/rate-limit', () => ({ limitGuestApi: limit }))
const { json, withRoute } = await import('@/server/http')

it('mọi route qua withRoute đều qua giới hạn khách, vượt thì 429 kèm thông báo', async () => {
  const route = withRoute(async (req: Request) => json({ path: new URL(req.url).pathname }))
  const req = new Request('http://x/api/v1/stories')
  expect((await route(req)).status).toBe(200)
  expect(limit).toHaveBeenCalledWith(req)
  limit.mockRejectedValueOnce(new AppError('RATE_LIMITED', 429, 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút'))
  const res = await route(req)
  expect(res.status).toBe(429)
  expect((await res.json()).error.code).toBe('RATE_LIMITED')
})
