import { z } from 'zod'
import type { Me, Role } from '@truyenoi/api/types'
import { decodeParam } from '@/lib/params'
import { AppError } from '@/server/http'
import { clientIp } from '@/server/rate-limit'
import { getViewer } from '@/server/session'

export const viewerId = async () => (await getViewer())?.id ?? null

// Who the chapter-read limit counts: the signed-in user, otherwise the guest's IP.
export const readerKey = async (h: Headers) => (await viewerId()) ?? `ip:${clientIp(h)}`

export async function requireRole(...roles: Role[]): Promise<Me> {
  const me = await getViewer()
  if (!me) throw new AppError('UNAUTHENTICATED', 401, 'Cần đăng nhập')
  if (!roles.includes(me.role)) throw new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
  return me
}

// Author-area routes: check the role before reading a body so a reader sending junk gets 403, not 400.
export const requireAuthorRole = () => requireRole('author', 'admin')

// Call before reading a body so guests get 401 rather than a validation error.
export const requireViewer = () => requireRole('reader', 'author', 'mod', 'admin')

// Path segments like [n] must be positive integers; anything else is simply a missing resource.
export function intParam(v: string): number {
  if (!/^[1-9]\d*$/.test(v)) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy nội dung')
  return Number(v)
}

// Same decoding as the pages, so one malformed id is a plain 404 everywhere.
export function chapterIdParam(raw: string): string {
  const id = decodeParam(raw)
  if (id === null) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy chương')
  return id
}

export async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown
  try { raw = await req.json() } catch { throw new AppError('VALIDATION_ERROR', 400, 'Nội dung gửi lên không phải JSON hợp lệ') }
  return schema.parse(raw)
}

export const readQuery = <T>(req: Request, schema: z.ZodType<T>): T => schema.parse(Object.fromEntries(new URL(req.url).searchParams))

export const optInt = (min = 1, max = Infinity) => z.coerce.number().int().min(min).max(max).optional()
