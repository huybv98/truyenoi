import { signIn } from '@/app/(site)/auth-actions'

const set = vi.fn()
vi.mock('next/headers', () => ({ cookies: async () => ({ set, delete: vi.fn() }) }))
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${to}`) } }))
afterEach(() => { vi.unstubAllEnvs(); set.mockReset() })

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
