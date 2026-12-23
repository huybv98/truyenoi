import { act, fireEvent, render, screen } from '@testing-library/react'
import Page from '@/app/(site)/thong-bao/page'
import { ToastProvider } from '@/components/common/Toast'
import { NotificationList } from '@/components/notifications/NotificationList'
import { UnreadProvider, useUnread } from '@/components/shell/unread'
import type { Notification } from '@truyenoi/api/types'

const apiFetch = vi.hoisted(() => vi.fn())
const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('@truyenoi/api/client', () => ({ apiFetch }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/server/session', () => ({ requireViewer: async () => ({ id: 'u' }) }))
vi.mock('@/server/services/notifications', () => ({
  listNotifications: async () => [{ id: 'n1', kind: 'system', href: '/x', text: 'Chào bạn', read: false, createdAt: new Date().toISOString() }],
}))

it('thông báo chưa đọc có chữ ẩn thị giác, không dùng aria-label trên span', async () => {
  const { container } = render(await Page())
  expect(screen.getByText('Chưa đọc')).toHaveClass('sr-only')
  expect(container.querySelector('span[aria-label]')).toBeNull()
})

describe('NotificationList', () => {
  const now = '2026-12-13T00:00:00.000Z'
  const items: Notification[] = [
    { id: 'n1', kind: 'new_chapter', text: 'Mùa Hạ Năm Ấy vừa có chương 120.', href: '/truyen/mua-ha-nam-ay/chuong/120', read: false, createdAt: now },
    { id: 'n2', kind: 'reply', text: 'Có người trả lời bạn.', href: '/truyen/mua-ha-nam-ay/binh-luan', read: false, createdAt: now },
    { id: 'n3', kind: 'system', text: 'Chào mừng.', href: '/kham-pha', read: true, createdAt: now },
  ]
  const Count = () => <output data-testid="count">{useUnread().count}</output>
  const setup = (list = items, count = 2) => render(<ToastProvider><UnreadProvider count={count}><NotificationList items={list} now={now} /><Count /></UnreadProvider></ToastProvider>)
  const row = (text: string) => screen.getByRole('link', { name: new RegExp(text) })
  const assertive = () => document.querySelector('[aria-live="assertive"]')!
  // Links navigate in a browser; jsdom only needs the click handler to run.
  const click = (el: HTMLElement) => { el.addEventListener('click', (e) => e.preventDefault(), { once: true }); fireEvent.click(el) }
  beforeEach(() => { apiFetch.mockReset().mockResolvedValue(undefined); router.refresh.mockReset() })

  it('bấm dòng chưa đọc: gọi PUT keepalive, dòng hết "Chưa đọc", số trừ 1, link giữ nguyên', async () => {
    setup()
    click(row('Mùa Hạ Năm Ấy'))
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/me/notifications/n1/read', expect.anything(), expect.objectContaining({ method: 'PUT', keepalive: true }))
    expect(row('Mùa Hạ Năm Ấy')).not.toHaveTextContent('Chưa đọc')
    expect(row('Mùa Hạ Năm Ấy')).toHaveAttribute('href', '/truyen/mua-ha-nam-ay/chuong/120')
    expect(screen.getByTestId('count')).toHaveTextContent('1')
  })
  it('bấm dòng đã đọc: không gọi API', () => {
    setup()
    click(row('Chào mừng'))
    expect(apiFetch).not.toHaveBeenCalled()
  })
  it('PUT lỗi khi bấm dòng: không văng lỗi', async () => {
    apiFetch.mockRejectedValue(new Error('down'))
    setup()
    click(row('Mùa Hạ Năm Ấy'))
    await act(async () => {})
    expect(row('Mùa Hạ Năm Ấy')).toHaveAttribute('href', '/truyen/mua-ha-nam-ay/chuong/120')
  })
  it('Đánh dấu đã đọc hết: gọi PUT, mọi dòng đã đọc, nút biến mất, số về 0, làm mới trang', async () => {
    setup()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc hết' })) })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/me/notifications/read', expect.anything(), expect.objectContaining({ method: 'PUT' }))
    expect(screen.queryByText('Chưa đọc')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc hết' })).toBeNull()
    expect(screen.getByTestId('count')).toHaveTextContent('0')
    expect(router.refresh).toHaveBeenCalled()
  })
  it('đọc hết lỗi: báo lỗi, các dòng giữ "Chưa đọc"', async () => {
    apiFetch.mockRejectedValue(new Error('down'))
    // Fresh ids: rows clicked in earlier tests stay read for the whole module, as in a browser tab.
    setup(items.map((n) => ({ ...n, id: `e-${n.id}` })))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc hết' })) })
    expect(assertive()).toHaveTextContent('Không thực hiện được')
    expect(screen.getAllByText('Chưa đọc')).toHaveLength(2)
  })
  it('dựng lại với props cũ (nút back): dòng đã bấm vẫn đã đọc và trang được làm mới', () => {
    const list = items.map((n) => ({ ...n, id: `b-${n.id}` }))
    const { unmount } = setup(list)
    click(row('Mùa Hạ Năm Ấy'))
    unmount()
    router.refresh.mockReset()
    setup(list)
    expect(row('Mùa Hạ Năm Ấy')).not.toHaveTextContent('Chưa đọc')
    expect(router.refresh).toHaveBeenCalled()
  })
  it('không còn dòng chưa đọc và số 0: không có nút', () => {
    setup(items.map((n) => ({ ...n, read: true })), 0)
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc hết' })).toBeNull()
  })
})
