import * as Sentry from '@sentry/nextjs'
import { ZodError } from 'zod'

import { AppError } from '@truyenoi/api/errors'
import { serverEnv } from '@/server/env'
import { limitGuestApi } from '@/server/rate-limit'
import { isMockMode } from '@/server/repo'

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
  // Caught here, so Next's onRequestError never sees it; a no-op when Sentry was not initialised (no SENTRY_DSN).
  Sentry.captureException(e)
  return json(errorBody('INTERNAL', 'Có lỗi xảy ra, vui lòng thử lại sau'), { status: 500 })
}

// Backend only: a write from another site's page carries its Origin. No Origin (native app, curl) passes and relies on the session check.
// Mock mode skips it because e2e serves on :3100 while SITE_URL says :3000.
function assertSameOrigin(req: Request): void {
  if (isMockMode() || req.method === 'GET' || req.method === 'HEAD') return
  const origin = req.headers.get('origin')
  if (origin !== null && origin !== new URL(serverEnv().siteUrl).origin) throw new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này')
}

export const withRoute = <A extends unknown[]>(handler: (...args: A) => Promise<Response>) =>
  async (...args: A): Promise<Response> => {
    try {
      if (args[0] instanceof Request) { assertSameOrigin(args[0]); await limitGuestApi(args[0]) }
      return await handler(...args)
    } catch (e) {
      return errorResponse(e)
    }
  }
