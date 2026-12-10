import { z } from 'zod'
import { ApiClientError, apiFetch } from '@/lib/api/client'

afterEach(() => vi.unstubAllGlobals())
const stub = (res: Response) => vi.stubGlobal('fetch', vi.fn(async () => res))

it('parse thành công theo schema', async () => {
  stub(Response.json({ following: true }))
  expect(await apiFetch('/api/v1/x', z.object({ following: z.boolean() }))).toEqual({ following: true })
})
it('lỗi API thành ApiClientError', async () => {
  stub(Response.json({ error: { code: 'NOT_FOUND', message: 'Không có' } }, { status: 404 }))
  await expect(apiFetch('/api/v1/x', z.unknown())).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Không có' })
})
it('phản hồi sai hình dạng bị từ chối', async () => {
  stub(Response.json({ following: 'yes' }))
  await expect(apiFetch('/api/v1/x', z.object({ following: z.boolean() }))).rejects.toBeInstanceOf(ApiClientError)
})
