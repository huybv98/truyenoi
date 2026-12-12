import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { compressImage, encodeMp3, fitSize, MAX_AUDIO_SEC } from '@/components/author/compress'

describe('fitSize', () => {
  it('thu về rộng 1000, giữ tỉ lệ', () => expect(fitSize(2000, 3000)).toEqual({ width: 1000, height: 1500 }))
  it('ảnh nhỏ giữ nguyên, không phóng to', () => expect(fitSize(800, 1200)).toEqual({ width: 800, height: 1200 }))
  it('ảnh dải dài quá giới hạn WebP thì báo lỗi', () => expect(() => fitSize(690, 20000)).toThrow('Ảnh quá dài'))
})

describe('compressImage', () => {
  const blobs: Blob[] = []
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- type and quality are read from mock.calls
  const toBlob = vi.fn(function (this: HTMLCanvasElement, cb: BlobCallback, _type?: string, _q?: number) { cb(blobs.shift() ?? null) })
  beforeEach(() => {
    blobs.length = 0
    toBlob.mockClear()
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 2000, height: 3000, close: vi.fn() })))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D)
    HTMLCanvasElement.prototype.toBlob = toBlob
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('xuất WebP chất lượng 0.75 ở cỡ đã thu', async () => {
    const out = new Blob(['x'], { type: 'image/webp' })
    blobs.push(out)
    expect(await compressImage(new Blob(['png']), 'page')).toBe(out)
    expect(toBlob).toHaveBeenCalledTimes(1)
    expect(toBlob.mock.calls[0].slice(1)).toEqual(['image/webp', 0.75])
    const canvas = toBlob.mock.contexts[0] as HTMLCanvasElement
    expect([canvas.width, canvas.height]).toEqual([1000, 1500])
  })
  it('quá 1MB thì hạ chất lượng xuống 0.6', async () => {
    blobs.push(new Blob([new Uint8Array(1024 ** 2 + 1)], { type: 'image/webp' }), new Blob(['x'], { type: 'image/webp' }))
    await compressImage(new Blob(['png']), 'page')
    expect(toBlob.mock.calls.map((c) => c[2])).toEqual([0.75, 0.6])
  })
  it('trình duyệt trả PNG thay vì WebP thì báo lỗi, không tải PNG lên', async () => {
    blobs.push(new Blob(['x'], { type: 'image/png' }))
    await expect(compressImage(new Blob(['png']), 'cover')).rejects.toThrow('không nén được ảnh WebP')
  })
})

describe('encodeMp3', () => {
  it('1 giây sóng sin ra MP3 64kbps khoảng 8KB', async () => {
    const samples = Float32Array.from({ length: 44100 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / 44100) * 0.5)
    const mp3 = await encodeMp3(samples, 44100)
    expect(mp3.type).toBe('audio/mpeg')
    expect(mp3.size).toBeGreaterThan(7000)
    expect(mp3.size).toBeLessThan(10000)
    const head = new Uint8Array(await mp3.slice(0, 2).arrayBuffer())
    expect(head[0]).toBe(0xff)
    expect(head[1] >> 5).toBe(0b111)
  })
  it('độ dài tối đa là số giây 64kbps vừa 30MB', () => expect(MAX_AUDIO_SEC).toBe(3932))
})
