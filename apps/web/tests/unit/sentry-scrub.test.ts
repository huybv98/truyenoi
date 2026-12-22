import type { Breadcrumb, ErrorEvent } from '@sentry/nextjs'
import { scrubBreadcrumb, scrubEvent } from '@/lib/sentry-scrub'

// /dat-lai-mat-khau?token= carries a live reset token (valid 1 h); whoever reads it in Sentry could reset that password.
const URL_WITH_TOKEN = 'http://localhost:3000/dat-lai-mat-khau?token=abc123&x=1'

it('xóa token đặt lại mật khẩu khỏi URL và Referer của sự kiện', () => {
  const e: ErrorEvent = { type: undefined, request: { url: URL_WITH_TOKEN, headers: { Referer: URL_WITH_TOKEN, 'User-Agent': 'ua' } } }
  const out = scrubEvent(e)
  expect(out.request?.url).toBe('http://localhost:3000/dat-lai-mat-khau?token=[Filtered]&x=1')
  expect(out.request?.headers?.Referer).toBe('http://localhost:3000/dat-lai-mat-khau?token=[Filtered]&x=1')
  expect(out.request?.headers?.['User-Agent']).toBe('ua')
})
it('xóa token trong breadcrumb điều hướng và fetch', () => {
  const nav: Breadcrumb = { category: 'navigation', data: { from: '/dat-lai-mat-khau?token=abc123', to: '/dang-nhap' } }
  expect(scrubBreadcrumb(nav).data).toEqual({ from: '/dat-lai-mat-khau?token=[Filtered]', to: '/dang-nhap' })
  const fetchCrumb: Breadcrumb = { category: 'fetch', data: { url: '/api/auth/reset-password/abc?token=abc123', method: 'POST' } }
  expect(scrubBreadcrumb(fetchCrumb).data?.url).toBe('/api/auth/reset-password/abc?token=[Filtered]')
})
