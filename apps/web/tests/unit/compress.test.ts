import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { avatarCrop, bannerCrop, compressAudio, compressImage, encodeMp3, fitSize, MAX_AUDIO_SEC } from '@/components/author/compress'

describe('avatarCrop', () => {
  it('ảnh ngang: cắt vuông giữa, thu về 256', () => expect(avatarCrop(1000, 600)).toEqual({ sx: 200, sy: 0, sw: 600, sh: 600, width: 256, height: 256 }))
  it('ảnh dọc nhỏ: cắt vuông giữa, phóng lên đúng 256', () => expect(avatarCrop(100, 300)).toEqual({ sx: 0, sy: 100, sw: 100, sh: 100, width: 256, height: 256 }))
})

describe('bannerCrop', () => {
  it('ảnh cao hơn 3:1: cắt giữa theo chiều dọc, thu về rộng 1500', () => expect(bannerCrop(3000, 2000)).toEqual({ sx: 0, sy: 500, sw: 3000, sh: 1000, width: 1500, height: 500 }))
  it('ảnh dài hơn 3:1: cắt giữa theo chiều ngang', () => expect(bannerCrop(2000, 500)).toEqual({ sx: 250, sy: 0, sw: 1500, sh: 500, width: 1500, height: 500 }))
  it('ảnh nhỏ không phóng to', () => expect(bannerCrop(900, 300)).toEqual({ sx: 0, sy: 0, sw: 900, sh: 300, width: 900, height: 300 }))
})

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
  // Safari and every iPhone/iPad browser (all WebKit) lack canvas WebP encoding, so "use Chrome" alone sends iOS users nowhere.
  it('lời khuyên khi không nén được WebP chỉ tới trình duyệt trên máy tính', async () => {
    blobs.push(new Blob(['x'], { type: 'image/png' }))
    await expect(compressImage(new Blob(['png']), 'cover')).rejects.toThrow('Hãy dùng Chrome, Edge hoặc Firefox trên máy tính.')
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

describe('compressAudio', () => {
  afterEach(() => vi.unstubAllGlobals())
  // At the 65-minute limit each decoded channel is ~0.7 GB; a separate mono array would add another full copy.
  it('trộn kênh vào chính kênh 0, không cấp thêm mảng dài bằng cả tệp', async () => {
    const ch0 = new Float32Array(1152).fill(0.5)
    const ch1 = new Float32Array(1152).fill(-0.5)
    const buffer = { length: 1152, numberOfChannels: 2, sampleRate: 44100, getChannelData: (c: number) => (c === 0 ? ch0 : ch1) }
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => buffer })
    const mp3 = await compressAudio(new Blob(['wav']))
    expect(mp3.type).toBe('audio/mpeg')
    expect(Array.from(ch0.slice(0, 3))).toEqual([0, 0, 0])
  })
})
