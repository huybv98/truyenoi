// Width and height from the first 30 bytes of a WebP file (RIFF container, first chunk VP8, VP8L or VP8X); null when it is not one.
export function webpSize(b: Uint8Array): { width: number; height: number } | null {
  const tag = (at: number) => String.fromCharCode(...b.subarray(at, at + 4))
  if (b.length < 30 || tag(0) !== 'RIFF' || tag(8) !== 'WEBP') return null
  const u16 = (at: number) => b[at] | (b[at + 1] << 8)
  const u24 = (at: number) => u16(at) | (b[at + 2] << 16)
  switch (tag(12)) {
    case 'VP8 ': // lossy: key frame start code, then 14-bit sizes (top 2 bits are scaling)
      if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null
      return { width: u16(26) & 0x3fff, height: u16(28) & 0x3fff }
    case 'VP8L': // lossless: signature byte, then width-1 and height-1 packed as 14 bits each
      if (b[20] !== 0x2f) return null
      return { width: 1 + (u16(21) & 0x3fff), height: 1 + ((u24(22) >> 6) & 0x3fff) }
    case 'VP8X': // extended: canvas width-1 and height-1 as 24 bits each
      return { width: 1 + u24(24), height: 1 + u24(27) }
    default:
      return null
  }
}
