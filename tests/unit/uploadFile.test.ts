import { uploadFile } from '@/components/author/uploadFile'

afterEach(() => vi.unstubAllGlobals())

it('presign 413: ném thông báo của máy chủ, không PUT', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'QUOTA_EXCEEDED', message: 'Vượt hạn mức dung lượng ảnh' } }), { status: 413 }))
  vi.stubGlobal('fetch', fetchMock)
  const file = new File(['x'.repeat(10)], 'a.webp')
  await expect(uploadFile('page', file, 1e9)).rejects.toThrow('Vượt hạn mức dung lượng ảnh')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls.every((c) => (c[1] as RequestInit).method !== 'PUT')).toBe(true)
})
