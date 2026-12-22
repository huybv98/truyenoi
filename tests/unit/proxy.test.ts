// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { proxy } from '@/proxy'

const req = (path: string, cookie?: string) => new NextRequest(`http://x${path}`, { headers: cookie ? { cookie } : {} })
const loc = (path: string, cookie?: string) => proxy(req(path, cookie)).headers.get('location')

afterEach(() => vi.unstubAllEnvs())

it('khách mở trang nào cũng sang đăng nhập, giữ đường quay lại', () => {
  expect(loc('/truyen/a?mode=listen')).toBe('http://x/dang-nhap?next=%2Ftruyen%2Fa%3Fmode%3Dlisten')
  expect(loc('/')).toBe('http://x/dang-nhap')
})

it('đăng nhập, đăng ký, quên và đặt lại mật khẩu mở cho khách', () => {
  for (const p of ['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau?token=t']) expect(loc(p), p).toBeNull()
})

it('trang thông tin mở cho khách, đường khác vẫn cần đăng nhập', () => {
  for (const p of ['/thong-tin/dieu-khoan', '/thong-tin/lien-he']) expect(loc(p), p).toBeNull()
  expect(loc('/thong-tin-gia')).toBe('http://x/dang-nhap?next=%2Fthong-tin-gia')
})

it('link hủy nhận email mở cho khách, chỉ đúng đường đó', () => {
  expect(loc('/huy-email?u=x&t=y')).toBeNull()
  expect(loc('/huy-email-khac')).toBe('http://x/dang-nhap?next=%2Fhuy-email-khac')
})

it('dữ liệu giả: có cookie vai trò thì cho qua', () => {
  expect(loc('/tu-truyen', 'mock_role=reader')).toBeNull()
})

it('backend: chỉ cookie phiên Better Auth cho qua, cookie vai trò giả thì không', () => {
  vi.stubEnv('MOCK', '0')
  expect(loc('/', 'better-auth.session_token=abc')).toBeNull()
  expect(loc('/', '__Secure-better-auth.session_token=abc')).toBeNull()
  expect(loc('/', 'mock_role=admin')).toBe('http://x/dang-nhap')
})

const csp = (path: string, cookie?: string) => proxy(req(path, cookie)).headers.get('content-security-policy')

it('trang có CSP: chặn script lạ, iframe, object; cho host media, upload, Sentry, Cloudflare', () => {
  vi.stubEnv('MOCK', '1')
  vi.stubEnv('MEDIA_BASE_URL', 'https://media.truyenoi.vn/')
  vi.stubEnv('S3_ENDPOINT', 'https://acc.r2.cloudflarestorage.com')
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://k@o1.ingest.sentry.io/2')
  const p = Object.fromEntries((csp('/', 'mock_role=reader') ?? '').split('; ').map((d) => [d.split(' ')[0], d]))
  expect(p['script-src']).toBe("script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com")
  expect(p['frame-ancestors']).toBe("frame-ancestors 'none'")
  expect(p['object-src']).toBe("object-src 'none'")
  expect(p['base-uri']).toBe("base-uri 'self'")
  expect(p['img-src']).toContain('https://media.truyenoi.vn')
  expect(p['media-src']).toBe("media-src 'self' blob: https://media.truyenoi.vn")
  expect(p['connect-src']).toBe("connect-src 'self' blob: https://acc.r2.cloudflarestorage.com https://o1.ingest.sentry.io https://cloudflareinsights.com")
})

it('CSP cả trên trang công khai; thiếu env thì bỏ host đó, không hỏng header', () => {
  vi.stubEnv('MEDIA_BASE_URL', '')
  vi.stubEnv('S3_ENDPOINT', 'khong-phai-url')
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '')
  expect(csp('/dang-nhap')).toContain("media-src 'self' blob:;")
  expect(csp('/thong-tin/lien-he')).toContain("connect-src 'self' blob: https://cloudflareinsights.com;")
})
