import { ZodError } from 'zod'

import { AppError } from '@/lib/errors'

export { AppError }

export const json = (data: unknown, init?: ResponseInit) => Response.json(data, init)
export const noContent = () => new Response(null, { status: 204 })

const errorBody = (code: string, message: string, fields?: Record<string, string>) => ({ error: { code, message, ...(fields && { fields }) } })

export function zodFields(e: ZodError): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const i of e.issues) fields[i.path.join('.') || '_'] ??= i.message
  return fields
}

export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) return json(errorBody(e.code, e.message, e.fields), { status: e.status })
  if (e instanceof ZodError) return json(errorBody('VALIDATION_ERROR', 'Dữ liệu không hợp lệ', zodFields(e)), { status: 400 })
  // Log for the server operator only; the response never carries the cause.
  console.error('Unhandled route error', e)
  return json(errorBody('INTERNAL', 'Có lỗi xảy ra, vui lòng thử lại sau'), { status: 500 })
}

export const withRoute = <A extends unknown[]>(handler: (...args: A) => Promise<Response>) =>
  async (...args: A): Promise<Response> => {
    try { return await handler(...args) } catch (e) { return errorResponse(e) }
  }
