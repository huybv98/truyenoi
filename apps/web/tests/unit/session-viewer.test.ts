import type { Role } from '@truyenoi/api/types'
import { getViewer, requireViewer } from '@/server/session'

let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${to}`) } }))

beforeEach(() => { cookie = undefined })

it.each(['reader', 'author', 'mod', 'admin'] as const)('getViewer đọc vai trò %s', async (role) => {
  cookie = role
  expect(await getViewer()).toEqual({ id: 'u1', name: 'Minh An', email: 'minhan@example.com', avatarUrl: null, role, showAdult: false, readerSettings: null })
})
it.each([undefined, 'xyz', ''])('getViewer null với cookie %s', async (v) => {
  cookie = v
  expect(await getViewer()).toBeNull()
})

const need = (next: string, role?: Role) => requireViewer(next, role)
it('khách bị chuyển tới đăng nhập', async () => {
  await expect(need('/x')).rejects.toThrow('REDIRECT /dang-nhap?next=%2Fx')
})
it('thiếu quyền về trang chủ', async () => {
  cookie = 'reader'
  await expect(need('/x', 'author')).rejects.toThrow('REDIRECT /')
  cookie = 'author'
  await expect(need('/x', 'admin')).rejects.toThrow('REDIRECT /')
})
it('admin thỏa mọi vai trò, tác giả thỏa author', async () => {
  cookie = 'admin'
  expect(await need('/x', 'author')).toEqual({ id: 'u1', name: 'Minh An', email: 'minhan@example.com', avatarUrl: null, role: 'admin', showAdult: false, readerSettings: null })
  cookie = 'author'
  expect(await need('/x', 'author')).toEqual({ id: 'u1', name: 'Minh An', email: 'minhan@example.com', avatarUrl: null, role: 'author', showAdult: false, readerSettings: null })
})
