import { presignResponseSchema } from '@truyenoi/api/schemas'
import { AVATAR_SIZE, centreSquare, CONTENT_TYPES, IMAGE_QUALITIES, LIMITS } from '@truyenoi/api/upload'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { currentSession, TIMEOUT } from '@/api/auth'
import { api, assertCurrent } from '@/api/client'

/** The longest side, in pixels, at which a picture is held in memory. */
const DECODED = 2048

/** The centre square of the picture as the server wants it: that many pixels, WebP, and light enough. */
async function shrink(uri: string): Promise<Uint8Array<ArrayBuffer>> {
  try {
    // In full, a photo of 200 megapixels takes 800 MB and the phone may close the app. The phone turns it upright and keeps its
    // ratio, so the size is asked of the result: the one that the picker tells is not this one.
    const whole = await ImageManipulator.manipulate(uri, { maxWidth: DECODED, maxHeight: DECODED }).renderAsync()
    let small
    try {
      const { x, y, side } = centreSquare(whole.width, whole.height)
      small = await ImageManipulator.manipulate(whole)
        .crop({ originX: x, originY: y, width: side, height: side })
        .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE })
        .renderAsync()
    } finally {
      // It takes up to 16 MB; the garbage collector does not see them.
      whole.release()
    }
    let bytes = new Uint8Array()
    for (const compress of IMAGE_QUALITIES) {
      const { base64 } = await small.saveAsync({ format: SaveFormat.WEBP, compress, base64: true })
      bytes = Uint8Array.from(atob(base64 ?? ''), (char) => char.charCodeAt(0))
      if (bytes.length <= LIMITS.avatar) break
    }
    // Still too heavy after the last one: the server says so when it is asked for the address.
    return bytes
  } catch { throw new Error('Không đọc được tệp ảnh') }
}

/** Uploads the picture for the person who is signed in now, and gives the key to save with the profile. */
export async function uploadAvatar(uri: string): Promise<string> {
  const session = currentSession()
  const contentType = CONTENT_TYPES.avatar
  const bytes = await shrink(uri)
  assertCurrent(session)
  const { uploadUrl, key } = await api('/api/v1/uploads/presign', presignResponseSchema, { method: 'POST', body: JSON.stringify({ kind: 'avatar', contentType, sizeBytes: bytes.length }) })
  let answer: Response
  try {
    // Another host: it gets the type that the address was signed for, and nothing of the session. Without `omit` the phone
    // sends the cookies that it keeps itself.
    answer = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': contentType }, body: bytes, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT) })
  } catch { throw new Error('Không kết nối được máy chủ') }
  if (!answer.ok) throw new Error('Tải tệp lên không thành công')
  return key
}
