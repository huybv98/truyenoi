import { LIMITS } from '@/lib/upload'

const MAX_WIDTH = 1000
// WebP stores each dimension in 14 bits.
const WEBP_MAX_SIDE = 16383
// Spec: one size, quality about 75; lower only when the file would exceed its upload limit.
const QUALITIES = [0.75, 0.6, 0.45]

// shortcut: a strip taller than WebP allows is refused, not split into pages; split it if authors upload long webtoon strips.
export function fitSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_WIDTH / width)
  const out = { width: Math.round(width * scale), height: Math.round(height * scale) }
  if (out.height > WEBP_MAX_SIDE) throw new Error('Ảnh quá dài, hãy cắt thành nhiều ảnh nhỏ hơn')
  return out
}

const encode = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q))

export async function compressImage(file: Blob, kind: 'cover' | 'page'): Promise<Blob> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { throw new Error('Không đọc được tệp ảnh') }
  const canvas = document.createElement('canvas')
  try {
    Object.assign(canvas, fitSize(bmp.width, bmp.height))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Không xử lý được ảnh trên trình duyệt này')
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  } finally { bmp.close() }
  let out: Blob | null = null
  for (const q of QUALITIES) {
    out = await encode(canvas, q)
    // Browsers that cannot encode WebP fall back to PNG without an error; uploading that as WebP would store a broken file.
    if (out?.type !== 'image/webp') throw new Error('Trình duyệt này không nén được ảnh WebP. Hãy dùng Chrome, Edge hoặc Firefox.')
    if (out.size <= LIMITS[kind]) break
  }
  // Still over the limit after the lowest quality: uploadFile reports the size error.
  return out!
}
