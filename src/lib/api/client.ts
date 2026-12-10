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

// path is the full URL path, e.g. '/api/v1/stories'. For 204 responses pass z.undefined() as the schema.
export async function apiFetch<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
  let res: Response
  try { res = await fetch(path, { ...init, headers }) } catch { throw new ApiClientError(0, 'NETWORK', 'Không kết nối được máy chủ') }
  const raw: unknown = res.status === 204 ? undefined : await res.json().catch(() => undefined)
  if (!res.ok) {
    const parsed = errorSchema.safeParse(raw)
    if (parsed.success) throw new ApiClientError(res.status, parsed.data.error.code, parsed.data.error.message, parsed.data.error.fields)
    throw new ApiClientError(res.status, 'UNKNOWN', 'Có lỗi xảy ra, vui lòng thử lại')
  }
  const out = schema.safeParse(raw)
  if (!out.success) throw new ApiClientError(res.status, 'BAD_RESPONSE', 'Phản hồi máy chủ không hợp lệ')
  return out.data
}
