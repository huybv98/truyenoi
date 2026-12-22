import { AVATAR_SIZE, BANNER_RATIO, LIMITS } from '@/lib/upload'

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

const BANNER_WIDTH = 1500

// Home carousel banner: the centre of the picture cut to exactly 3:1, then scaled down to at most 1500px wide (never up).
export function bannerCrop(width: number, height: number): { sx: number; sy: number; sw: number; sh: number; width: number; height: number } {
  const sw = Math.min(width, Math.round(height * BANNER_RATIO))
  const sh = Math.round(sw / BANNER_RATIO)
  const out = Math.min(sw, BANNER_WIDTH)
  return { sx: Math.round((width - sw) / 2), sy: Math.round((height - sh) / 2), sw, sh, width: out, height: Math.round(out / BANNER_RATIO) }
}

// Profile picture: the centre square of the picture, scaled to exactly 256px (up too, so the server can insist on one size).
export function avatarCrop(width: number, height: number): { sx: number; sy: number; sw: number; sh: number; width: number; height: number } {
  const side = Math.min(width, height)
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), sw: side, sh: side, width: AVATAR_SIZE, height: AVATAR_SIZE }
}

const encode = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q))

export async function compressImage(file: Blob, kind: 'cover' | 'page' | 'banner' | 'avatar'): Promise<Blob> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { throw new Error('Không đọc được tệp ảnh') }
  const canvas = document.createElement('canvas')
  try {
    const crop = kind === 'banner' ? bannerCrop(bmp.width, bmp.height) : kind === 'avatar' ? avatarCrop(bmp.width, bmp.height)
      : { sx: 0, sy: 0, sw: bmp.width, sh: bmp.height, ...fitSize(bmp.width, bmp.height) }
    Object.assign(canvas, { width: crop.width, height: crop.height })
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Không xử lý được ảnh trên trình duyệt này')
    ctx.drawImage(bmp, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height)
  } finally { bmp.close() }
  let out: Blob | null = null
  for (const q of QUALITIES) {
    out = await encode(canvas, q)
    // Browsers that cannot encode WebP fall back to PNG without an error; uploading that as WebP would store a broken file.
    // Safari and every iPhone/iPad browser (all WebKit) are among them, hence "trên máy tính".
    if (out?.type !== 'image/webp') throw new Error('Trình duyệt này không nén được ảnh WebP. Hãy dùng Chrome, Edge hoặc Firefox trên máy tính.')
    if (out.size <= LIMITS[kind]) break
  }
  // Still over the limit after the lowest quality: uploadFile reports the size error.
  return out!
}

const MP3_KBPS = 64
const SAMPLE_RATE = 44100
// lamejs encodes 1152-sample frames; a few hundred frames per block keeps each pause short.
const BLOCK = 1152 * 256
// The longest audio that still fits the file limit at 64 kbps, checked before decoding so a long file never fills the tab's memory.
export const MAX_AUDIO_SEC = Math.floor((LIMITS.audio * 8) / (MP3_KBPS * 1000))

export function readDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const a = new Audio()
    const done = () => { URL.revokeObjectURL(url); a.removeAttribute('src') }
    a.onloadedmetadata = () => { done(); resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0) }
    a.onerror = () => { done(); reject(new Error('Không đọc được tệp audio')) }
    a.src = url
  })
}

// Mono 64 kbps MP3 (spec). Encodes block by block and yields in between, so a long chapter does not freeze the page.
export async function encodeMp3(samples: Float32Array, sampleRate: number): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs')
  const enc = new Mp3Encoder(1, sampleRate, MP3_KBPS)
  const parts: Uint8Array<ArrayBuffer>[] = []
  // lamejs hands back Int8Array at runtime despite its types; copy the same bytes as unsigned.
  const keep = (p: Uint8Array) => { if (p.length) parts.push(new Uint8Array(new Uint8Array(p.buffer, p.byteOffset, p.byteLength))) }
  for (let i = 0; i < samples.length; i += BLOCK) {
    keep(enc.encodeBuffer(Int16Array.from(samples.subarray(i, i + BLOCK), (x) => Math.max(-1, Math.min(1, x)) * 0x7fff)))
    await new Promise((r) => setTimeout(r, 0))
  }
  keep(enc.flush())
  return new Blob(parts, { type: 'audio/mpeg' })
}

// Decodes MP3, M4A or WAV at 44.1 kHz (the browser resamples), averages the channels to mono, then encodes.
export async function compressAudio(file: Blob): Promise<Blob> {
  let audio: AudioBuffer
  try { audio = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await file.arrayBuffer()) } catch { throw new Error('Không đọc được tệp audio') }
  // Mix into channel 0 in place: at the 65-minute limit a separate mono array would add another ~0.7 GB to the tab.
  const n = audio.numberOfChannels
  const mono = audio.getChannelData(0)
  for (let c = 1; c < n; c++) {
    const data = audio.getChannelData(c)
    for (let i = 0; i < mono.length; i++) mono[i] += data[i]
  }
  if (n > 1) for (let i = 0; i < mono.length; i++) mono[i] /= n
  return encodeMp3(mono, audio.sampleRate)
}
