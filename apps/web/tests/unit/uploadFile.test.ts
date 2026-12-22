import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('presign bị giới hạn tốc độ (429)', () => {
  const limited = () => new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' } }), { status: 429 })
  const ok = () => new Response(JSON.stringify({ uploadUrl: '/up', key: 'page/k', expiresAt: new Date().toISOString() }), { status: 200 })
  const presigns = (m: ReturnType<typeof vi.fn>) => m.mock.calls.filter((c) => String(c[0]).includes('/presign')).length
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('chờ rồi thử lại, báo đang chờ một lần', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(limited()).mockResolvedValueOnce(ok()).mockResolvedValueOnce(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const onWait = vi.fn()
    const done = uploadFile('page', new Blob(['x']), 1e9, 's', onWait)
    await vi.runAllTimersAsync()
    await expect(done).resolves.toBe('page/k')
    expect(presigns(fetchMock)).toBe(2)
    expect(onWait).toHaveBeenCalledTimes(1)
  })
  it('hết 4 lần thử lại thì báo lỗi của máy chủ', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => limited())
    vi.stubGlobal('fetch', fetchMock)
    const done = uploadFile('page', new Blob(['x']), 1e9)
    const settled = expect(done).rejects.toThrow('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút')
    await vi.runAllTimersAsync()
    await settled
    expect(presigns(fetchMock)).toBe(5)
  })
})
