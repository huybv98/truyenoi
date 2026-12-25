import { z } from 'zod'

export class ApiClientError extends Error {
  status: number
  code: string
  fields?: Record<string, string>
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string(), fields: z.record(z.string(), z.string()).optional() }) })

export interface ApiOptions {
  baseUrl?: string // origin put before the path; empty on the web, which is same-origin
  headers?: () => HeadersInit | Promise<HeadersInit> // read before every request; a header given for one call wins
  credentials?: RequestCredentials
  onUnauthenticated?: () => void // runs on every 401, before the error is thrown; a lost network is not a 401
}

export function createApiFetch(o: ApiOptions = {}) {
  // path is the full URL path, e.g. '/api/v1/stories'. For 204 responses pass z.undefined() as the schema.
  return async function apiFetch<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers)
    if (o.headers) new Headers(await o.headers()).forEach((v, k) => { if (!headers.has(k)) headers.set(k, v) })
    if (init?.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
    let res: Response
    try { res = await fetch(`${o.baseUrl ?? ''}${path}`, { credentials: o.credentials, ...init, headers }) } catch { throw new ApiClientError(0, 'NETWORK', 'Không kết nối được máy chủ') }
    const badResponse = () => new ApiClientError(res.status, 'BAD_RESPONSE', 'Phản hồi máy chủ không hợp lệ')
    let raw: unknown
    // A 200 without JSON, such as the sign-in page of a Wi-Fi, must not pass for the "done, nothing to say" of a 204.
    if (res.status !== 204) {
      try { raw = await res.json() } catch { if (res.ok) throw badResponse() }
    }
    if (!res.ok) {
      if (res.status === 401) o.onUnauthenticated?.()
      const parsed = errorSchema.safeParse(raw)
      if (parsed.success) throw new ApiClientError(res.status, parsed.data.error.code, parsed.data.error.message, parsed.data.error.fields)
      throw new ApiClientError(res.status, 'UNKNOWN', 'Có lỗi xảy ra, vui lòng thử lại')
    }
    const out = schema.safeParse(raw)
    if (!out.success) throw badResponse()
    return out.data
  }
}

export const apiFetch = createApiFetch()
