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

it.each([['page', 'image/webp'], ['audio', 'audio/mpeg']] as const)('PUT %s gửi content-type %s như chữ ký presign', async (kind, type) => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ uploadUrl: '/up', key: `${kind}/k`, expiresAt: new Date().toISOString() }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await expect(uploadFile(kind, new Blob(['x']), 1e9)).resolves.toBe(`${kind}/k`)
  const put = fetchMock.mock.calls[1][1] as RequestInit
  expect(put.method).toBe('PUT')
  expect(new Headers(put.headers).get('content-type')).toBe(type)
})
