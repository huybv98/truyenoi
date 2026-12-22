// @vitest-environment node
import { z } from 'zod'
import { AppError, withRoute } from '@/server/http'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException }))

beforeEach(() => captureException.mockClear())
afterEach(() => vi.restoreAllMocks())

it('lỗi lạ trong route được gửi Sentry đúng một lần', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const boom = new Error('boom')
  const r = await withRoute(async () => { throw boom })()
  expect(r.status).toBe(500)
  expect(captureException).toHaveBeenCalledOnce()
  expect(captureException).toHaveBeenCalledWith(boom)
})

it('AppError và ZodError là lỗi nghiệp vụ, không gửi Sentry', async () => {
  expect((await withRoute(async () => { throw new AppError('NOT_FOUND', 404, 'x') })()).status).toBe(404)
  expect((await withRoute(async () => z.object({ a: z.string() }).parse({}) && new Response())()).status).toBe(400)
  expect(captureException).not.toHaveBeenCalled()
})
