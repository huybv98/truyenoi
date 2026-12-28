import type { Breadcrumb, ErrorEvent } from '@sentry/nextjs'
import { scrubBreadcrumb, scrubEvent, sentryOptions } from '@/lib/sentry-scrub'

// /dat-lai-mat-khau?token= carries a live reset token (valid 1 h); whoever reads it in Sentry could reset that password.
const URL_WITH_TOKEN = 'http://localhost:3000/dat-lai-mat-khau?token=abc123&x=1'

it('bỏ phần sau dấu hỏi khỏi URL và Referer của sự kiện', () => {
  const e: ErrorEvent = { type: undefined, request: { url: URL_WITH_TOKEN, headers: { Referer: URL_WITH_TOKEN, 'User-Agent': 'ua?' } } }
  const out = scrubEvent(e)
  expect(out.request?.url).toBe('http://localhost:3000/dat-lai-mat-khau')
  expect(out.request?.headers?.Referer).toBe('http://localhost:3000/dat-lai-mat-khau')
  expect(out.request?.headers?.['User-Agent']).toBe('ua?')
})
it('bỏ phần sau dấu hỏi trong breadcrumb điều hướng và fetch', () => {
  const nav: Breadcrumb = { category: 'navigation', data: { from: '/dat-lai-mat-khau?token=abc123', to: '/dang-nhap' } }
  expect(scrubBreadcrumb(nav)?.data).toEqual({ from: '/dat-lai-mat-khau', to: '/dang-nhap' })
  const fetchCrumb: Breadcrumb = { category: 'fetch', data: { url: '/api/auth/reset-password/abc?token=abc123', method: 'POST' } }
  expect(scrubBreadcrumb(fetchCrumb)?.data?.url).toBe('/api/auth/reset-password/abc')
})
it('request máy chủ gửi đi chỉ còn tên máy đích: đường dẫn của địa chỉ nhận thông báo là bí mật', () => {
  const push: Breadcrumb = { category: 'http', type: 'http', data: { url: 'https://fcm.googleapis.com/fcm/send/bi-mat', status_code: 410 } }
  expect(scrubBreadcrumb(push)?.data).toEqual({ url: 'https://fcm.googleapis.com', status_code: 410 })
})
it('bỏ hẳn breadcrumb của console: chưa có SMTP thì thư có đường dẫn đặt lại mật khẩu được ghi ra đó', () => {
  const mail: Breadcrumb = { category: 'console', message: `[mail] a@x.vn ${URL_WITH_TOKEN}`, data: { arguments: ['[mail]', 'a@x.vn', URL_WITH_TOKEN], logger: 'console' } }
  expect(scrubBreadcrumb({ ...mail })).toBeNull()
  const e: ErrorEvent = { type: undefined, breadcrumbs: [mail, { category: 'navigation', data: { from: URL_WITH_TOKEN } }] }
  expect(scrubEvent(e).breadcrumbs).toEqual([{ category: 'navigation', data: { from: 'http://localhost:3000/dat-lai-mat-khau' } }])
})
it('trình duyệt khởi động Sentry với đúng các giới hạn của máy chủ', async () => {
  const init = vi.fn()
  vi.doMock('@sentry/nextjs', () => ({ init, captureRouterTransitionStart: vi.fn() }))
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://khoa@example.com/1')
  await import('@/instrumentation-client')
  expect(init).toHaveBeenCalledExactlyOnceWith({ dsn: 'https://khoa@example.com/1', ...sentryOptions })
  // tests/db/error-values.test.ts shows what these do.
  expect(sentryOptions.dataCollection).toMatchObject({ userInfo: false, urlQueryParams: false })
})
