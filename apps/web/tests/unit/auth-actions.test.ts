import { signIn, signOut } from '@/app/(site)/auth-actions'

const set = vi.fn()
const del = vi.fn()
vi.mock('next/headers', () => ({ cookies: async () => ({ set, delete: del }) }))
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${to}`) } }))
afterEach(() => { vi.unstubAllEnvs(); set.mockReset(); del.mockReset() })

const form = () => { const f = new FormData(); f.set('email', 'a@b.c'); f.set('password', 'x'); return f }

it('đăng nhập giả bị từ chối khi chạy backend thật, không đặt cookie vai trò', async () => {
  vi.stubEnv('MOCK', '0')
  await expect(signIn({ error: null, email: '' }, form())).rejects.toThrow('chế độ dữ liệu giả')
  expect(set).not.toHaveBeenCalled()
})
it('chế độ giả vẫn đăng nhập như cũ', async () => {
  vi.stubEnv('MOCK', '1')
  await expect(signIn({ error: null, email: '' }, form())).rejects.toThrow('REDIRECT /')
  expect(set).toHaveBeenCalled()
})
it('đăng xuất giả bị từ chối khi chạy backend thật', async () => {
  vi.stubEnv('MOCK', '0')
  await expect(signOut()).rejects.toThrow('chế độ dữ liệu giả')
  expect(del).not.toHaveBeenCalled()
})
it('chế độ giả vẫn đăng xuất bằng cách xóa cookie vai trò', async () => {
  vi.stubEnv('MOCK', '1')
  await expect(signOut()).rejects.toThrow('REDIRECT /')
  expect(del).toHaveBeenCalled()
})
