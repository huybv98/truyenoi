// @vitest-environment node
import sharp from 'sharp'
import { webpSize } from '@/lib/webp'

it.each([['lossy', {}], ['lossless', { lossless: true }], ['alpha (VP8X)', { alphaQuality: 50 }]])('đọc kích thước WebP %s', async (_n, o) => {
  const b = await sharp({ create: { width: 37, height: 21, channels: 4, background: '#0000' } }).webp(o).toBuffer()
  expect(webpSize(new Uint8Array(b))).toEqual({ width: 37, height: 21 })
})
it('PNG và dữ liệu cụt trả null', async () => {
  expect(webpSize(new Uint8Array(await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).png().toBuffer()))).toBeNull()
  expect(webpSize(new Uint8Array([0x52, 0x49, 0x46, 0x46]))).toBeNull()
})
it('ảnh lớn: đọc đủ 14 bit chiều rộng và cao', async () => {
  for (const o of [{}, { lossless: true }]) {
    const b = await sharp({ create: { width: 3000, height: 2049, channels: 3, background: '#fff' } }).webp(o).toBuffer()
    expect(webpSize(new Uint8Array(b))).toEqual({ width: 3000, height: 2049 })
  }
})
