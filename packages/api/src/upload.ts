import type { UploadKind } from './types'

export const LIMITS: Record<UploadKind, number> = { cover: 2 * 1024 ** 2, page: 1024 ** 2, audio: 30 * 1024 ** 2, banner: 1024 ** 2, avatar: 100 * 1024 }
export const CONTENT_TYPES: Record<UploadKind, string> = { cover: 'image/webp', page: 'image/webp', audio: 'audio/mpeg', banner: 'image/webp', avatar: 'image/webp' }
// Spec: one size, quality about 75; lower only when the file would exceed its upload limit.
export const IMAGE_QUALITIES = [0.75, 0.6, 0.45]
// Profile pictures: exactly this many pixels square.
export const AVATAR_SIZE = 256

/** The largest square in the middle of a picture. */
export function centreSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height)
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side }
}
