// Copied from UPLOAD_KEY in packages/api/src/schemas.ts so the bundle stays free of zod; a unit test keeps the two in sync.
export const MEDIA_KEY = /^(cover|page|banner|avatar)\/[\w-]+\.webp$|^audio\/[\w-]+\.mp3$/

// Structural subset of R2Bucket/R2ObjectBody: the Workers types are globals that must not leak into the Next typecheck.
// src/check-r2.ts proves the real R2Bucket satisfies it.
export interface MediaBucket {
  get(
    key: string,
    options: { range: Headers },
  ): Promise<{
    body: ReadableStream
    size: number
    httpEtag: string
    range?: { offset?: number; length?: number; suffix?: number }
    writeHttpMetadata(headers: Headers): void
  } | null>
}

// Pending uploads are arbitrary author bytes served under their key, so browsers must not sniff past the declared type.
const NOSNIFF = { 'x-content-type-options': 'nosniff' }
const text = (status: number, body: string) => new Response(body, { status, headers: NOSNIFF })

// Other sites embedding our media would spend the Worker's daily request quota. A missing Referer (the app, a direct
// open, a no-referrer policy) is allowed: it cannot be told apart from a real reader, and scraping in bulk is already
// limited where the URLs come from (gateChapterRead), since keys are random UUIDs.
function foreignReferer(req: Request, allowed: readonly string[]): boolean {
  const ref = req.headers.get('referer')
  if (allowed.length === 0 || !ref) return false
  try {
    return !allowed.includes(new URL(ref).origin)
  } catch {
    return true
  }
}

export async function handleMedia(req: Request, bucket: MediaBucket, allowedOrigins: readonly string[] = []): Promise<Response> {
  if (req.method !== 'GET') return text(405, 'Method Not Allowed')
  if (foreignReferer(req, allowedOrigins)) return text(403, 'Forbidden')
  const key = new URL(req.url).pathname.slice(1)
  if (!MEDIA_KEY.test(key)) return text(404, 'Not Found')
  let obj: Awaited<ReturnType<MediaBucket['get']>>
  try {
    obj = await bucket.get(key, { range: req.headers })
  } catch (e) {
    // R2 throws on a Range it cannot satisfy (e.g. offset past EOF); the size is unknown here, so reply with a bare 416. Other failures still surface.
    if (req.headers.has('range')) return text(416, 'Range Not Satisfiable')
    throw e
  }
  if (!obj) return text(404, 'Not Found')

  const headers = new Headers({
    'content-type': key.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp',
    etag: obj.httpEtag,
    'accept-ranges': 'bytes',
    'cache-control': 'public, max-age=31536000, immutable',
    ...NOSNIFF,
  })
  const r = obj.range
  // No range from R2 means it served the whole object, so answer 200 even if the client asked for a slice.
  if (!r) return new Response(obj.body, { status: 200, headers })

  const last = obj.size - 1
  let start: number
  let end: number
  if (r.suffix !== undefined) {
    start = Math.max(obj.size - r.suffix, 0)
    end = last
  } else {
    start = r.offset ?? 0
    end = r.length === undefined ? last : Math.min(start + r.length - 1, last)
  }
  headers.set('content-range', `bytes ${start}-${end}/${obj.size}`)
  return new Response(obj.body, { status: 206, headers })
}

type Env = { MEDIA: MediaBucket; ALLOWED_ORIGINS?: string }
const origins = (list?: string) => (list ?? '').split(',').map((o) => o.trim()).filter(Boolean)
const worker = { fetch: (req: Request, env: Env) => handleMedia(req, env.MEDIA, origins(env.ALLOWED_ORIGINS)) }
export default worker
