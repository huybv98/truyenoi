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

it('dữ liệu giả: có cookie vai trò thì cho qua', () => {
  expect(loc('/tu-truyen', 'mock_role=reader')).toBeNull()
})

it('backend: chỉ cookie phiên Better Auth cho qua, cookie vai trò giả thì không', () => {
  vi.stubEnv('MOCK', '0')
  expect(loc('/', 'better-auth.session_token=abc')).toBeNull()
  expect(loc('/', '__Secure-better-auth.session_token=abc')).toBeNull()
  expect(loc('/', 'mock_role=admin')).toBe('http://x/dang-nhap')
})
