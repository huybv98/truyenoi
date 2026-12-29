import { render } from '@testing-library/react'
import ReaderLayout from '@/app/(reader)/layout'

const h = vi.hoisted(() => ({ mock: false, syncPush: vi.fn() }))
vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u1' }) }))
vi.mock('@/server/repo', () => ({ isMockMode: () => h.mock }))
vi.mock('@/lib/push-client', () => ({ syncPush: h.syncPush }))
beforeEach(() => { h.syncPush.mockClear() })

it('đăng nhập xong vào thẳng trang đọc: gắn lại thông báo đẩy với phiên mới, như các trang khác', async () => {
  h.mock = false
  render(await ReaderLayout({ children: 'chữ' }))
  expect(h.syncPush).toHaveBeenCalledExactlyOnceWith('u1')
})
it('chế độ dữ liệu giả không có thông báo đẩy', async () => {
  h.mock = true
  render(await ReaderLayout({ children: 'chữ' }))
  expect(h.syncPush).not.toHaveBeenCalled()
})
