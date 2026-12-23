// @vitest-environment node
import { UPLOAD_KEY } from '@truyenoi/api/schemas'
import worker, { MEDIA_KEY, handleMedia } from '../../workers/media/src/index'

type Range = { offset?: number; length?: number; suffix?: number }
const bytes = (n: number) => new Uint8Array(n).map((_, i) => i % 256)

function bucket(size: number, range?: Range) {
  const get = vi.fn(async (...[]: [string, { range: Headers }]) => ({
    body: new Blob([bytes(range ? 0 : size)]).stream(),
    size,
    httpEtag: '"abc"',
    range,
    writeHttpMetadata: () => {},
  }))
  return { get }
}
const req = (path: string, init?: RequestInit) => new Request(`https://media.example${path}`, init)

it('ảnh 200 với cache immutable và ETag', async () => {
  const b = bucket(1000)
  const res = await handleMedia(req('/cover/a-1.webp'), b)
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toBe('image/webp')
  expect(res.headers.get('etag')).toBe('"abc"')
  expect(res.headers.get('accept-ranges')).toBe('bytes')
  expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  expect(res.headers.get('content-range')).toBeNull()
  expect(b.get.mock.calls[0][0]).toBe('cover/a-1.webp')
})

it('mọi phản hồi có X-Content-Type-Options: nosniff', async () => {
  // A pending upload is arbitrary bytes from an author, served under its key before it is ever checked.
  const responses = [
    await handleMedia(req('/cover/a-1.webp'), bucket(1000)),
    await handleMedia(req('/audio/x.mp3', { headers: { range: 'bytes=0-1' } }), bucket(1000, { offset: 0, length: 2 })),
    await handleMedia(req('/khong-hop-le'), bucket(1)),
    await handleMedia(req('/cover/a-1.webp', { method: 'POST' }), bucket(1)),
  ]
  expect(responses.map((r) => [r.status, r.headers.get('x-content-type-options')])).toEqual([[200, 'nosniff'], [206, 'nosniff'], [404, 'nosniff'], [405, 'nosniff']])
})

it('audio có Content-Type audio/mpeg', async () => {
  const res = await handleMedia(req('/audio/x.mp3'), bucket(10))
  expect(res.headers.get('content-type')).toBe('audio/mpeg')
})

it('Range bytes=0-99 của tệp 1000 byte trả 206, Content-Range bytes 0-99/1000, thân 100 byte', async () => {
  const b = bucket(1000, { offset: 0, length: 100 })
  b.get.mockImplementationOnce(async () => ({ body: new Blob([bytes(100)]).stream(), size: 1000, httpEtag: '"abc"', range: { offset: 0, length: 100 }, writeHttpMetadata: () => {} }))
  const res = await handleMedia(req('/audio/x.mp3', { headers: { range: 'bytes=0-99' } }), b)
  expect(res.status).toBe(206)
  expect(res.headers.get('content-range')).toBe('bytes 0-99/1000')
  expect((await res.arrayBuffer()).byteLength).toBe(100)
  expect(b.get.mock.calls[0][1].range.get('range')).toBe('bytes=0-99')
})

it.each<[string, Range, string]>([
  ['offset và length', { offset: 10, length: 20 }, 'bytes 10-29/1000'],
  ['chỉ offset', { offset: 900 }, 'bytes 900-999/1000'],
  ['chỉ length', { length: 50 }, 'bytes 0-49/1000'],
  ['suffix', { suffix: 100 }, 'bytes 900-999/1000'],
  ['suffix lớn hơn tệp', { suffix: 5000 }, 'bytes 0-999/1000'],
])('Content-Range cho %s', async (_n, range, expected) => {
  const res = await handleMedia(req('/audio/x.mp3', { headers: { range: 'bytes=0-1' } }), bucket(1000, range))
  expect(res.status).toBe(206)
  expect(res.headers.get('content-range')).toBe(expected)
})

it('có header Range nhưng R2 không trả range thì 200 toàn thân', async () => {
  const res = await handleMedia(req('/audio/x.mp3', { headers: { range: 'bytes=0-1' } }), bucket(1000))
  expect(res.status).toBe(200)
  expect(res.headers.get('content-range')).toBeNull()
})

it.each(['/backups/2026-12-11.sql.gz', '/../x', '/cover/a.png', '/page/a.webp/x'])('khóa %s ngoài định dạng thì 404, không gọi bucket', async (path) => {
  const b = bucket(1)
  expect((await handleMedia(req(path), b)).status).toBe(404)
  expect(b.get).not.toHaveBeenCalled()
})

it('không có object thì 404', async () => {
  const res = await handleMedia(req('/cover/a.webp'), { get: async () => null })
  expect(res.status).toBe(404)
})

it('POST bị 405', async () => {
  const b = bucket(1)
  const res = await handleMedia(req('/cover/a.webp', { method: 'POST' }), b)
  expect(res.status).toBe(405)
  expect(b.get).not.toHaveBeenCalled()
})

it('export mặc định gọi bucket MEDIA', async () => {
  const b = bucket(1)
  const res = await worker.fetch(req('/page/p.webp'), { MEDIA: b })
  expect(res.status).toBe(200)
})

it('MEDIA_KEY khớp UPLOAD_KEY trên các khóa mẫu', () => {
  const samples = ['cover/a.webp', 'avatar/a.webp', 'banner/a.webp', 'avatar/a.png', 'page/a-b_1.webp', 'audio/x.mp3', 'cover/a.png', 'audio/x.webp', 'page/a.webp/x', 'cover/../x.webp', '../cover/a.webp', 'cover/.webp', 'backups/2026.sql.gz', 'cover/a.webp\n', '']
  const app = (k: string) => Object.values(UPLOAD_KEY).some((re) => re.test(k))
  for (const k of samples) expect(MEDIA_KEY.test(k), k).toBe(app(k))
})

describe('R2 ném lỗi', () => {
  const boom = { get: async (): Promise<never> => { throw new Error('range not satisfiable') } }

  it('có Range thì 416, không cache immutable', async () => {
    const res = await handleMedia(req('/audio/x.mp3', { headers: { range: 'bytes=5000-' } }), boom)
    expect(res.status).toBe(416)
    expect(res.headers.get('cache-control')).toBeNull()
  })

  it('không có Range thì lỗi lan ra', async () => {
    await expect(handleMedia(req('/audio/x.mp3'), boom)).rejects.toThrow('range not satisfiable')
  })
})

describe('chặn site khác nhúng (hotlink)', () => {
  const allowed = ['https://truyenoi.vn']
  const withReferer = (referer?: string) => req('/audio/x.mp3', referer ? { headers: { referer } } : undefined)

  it('Referer từ site khác bị 403, không đọc bucket', async () => {
    const b = bucket(1000)
    const res = await handleMedia(withReferer('https://site-la.com/trang'), b, allowed)
    expect(res.status).toBe(403)
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(b.get).not.toHaveBeenCalled()
  })

  it('Referer của site mình, hoặc không có Referer (app, mở thẳng) vẫn được', async () => {
    expect((await handleMedia(withReferer('https://truyenoi.vn/truyen/a/nghe/1'), bucket(1000), allowed)).status).toBe(200)
    expect((await handleMedia(withReferer(), bucket(1000), allowed)).status).toBe(200)
  })

  it('Referer hỏng bị 403', async () => {
    expect((await handleMedia(withReferer('khong-phai-url'), bucket(1000), allowed)).status).toBe(403)
  })

  it('không cấu hình danh sách thì không chặn', async () => {
    expect((await handleMedia(withReferer('https://site-la.com/'), bucket(1000))).status).toBe(200)
    expect((await handleMedia(withReferer('https://site-la.com/'), bucket(1000), [])).status).toBe(200)
  })

  it('worker đọc ALLOWED_ORIGINS, cách nhau bởi dấu phẩy', async () => {
    const env = { MEDIA: bucket(1000), ALLOWED_ORIGINS: 'https://truyenoi.vn, https://www.truyenoi.vn' }
    expect((await worker.fetch(withReferer('https://www.truyenoi.vn/'), env)).status).toBe(200)
    expect((await worker.fetch(withReferer('https://site-la.com/'), env)).status).toBe(403)
  })
})
