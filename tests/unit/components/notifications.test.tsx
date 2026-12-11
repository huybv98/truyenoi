import { render, screen } from '@testing-library/react'
import Page from '@/app/(site)/thong-bao/page'

vi.mock('@/server/session', () => ({ requireViewer: async () => ({ id: 'u' }) }))
vi.mock('@/server/services/notifications', () => ({
  listNotifications: async () => [{ id: 'n1', kind: 'system', href: '/x', text: 'Chào bạn', read: false, createdAt: new Date().toISOString() }],
}))

it('thông báo chưa đọc có chữ ẩn thị giác, không dùng aria-label trên span', async () => {
  const { container } = render(await Page())
  expect(screen.getByText('Chưa đọc')).toHaveClass('sr-only')
  expect(container.querySelector('span[aria-label]')).toBeNull()
})
