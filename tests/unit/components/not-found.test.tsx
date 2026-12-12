import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import NotFound from '@/app/not-found'

const apiFetch = vi.fn()
vi.mock('next/navigation', () => ({ usePathname: () => '/truyen/kiem-tam-van-dao-x' }))
vi.mock('@/lib/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))

beforeEach(() => { apiFetch.mockReset() })

it('tìm truyện theo đoạn cuối của địa chỉ và hiện link tới truyện', async () => {
  apiFetch.mockResolvedValue({ items: [{ id: '1', slug: 'kiem-tam-van-dao', title: 'Kiếm Tâm Vấn Đạo' }], page: 1, pageSize: 3, total: 1, hasMore: false })
  render(<NotFound />)
  expect(await screen.findByRole('link', { name: /Kiếm Tâm Vấn Đạo/ })).toHaveAttribute('href', '/truyen/kiem-tam-van-dao')
  expect(apiFetch).toHaveBeenCalledTimes(1)
  const url = new URL(apiFetch.mock.calls[0][0] as string, 'http://x')
  expect(url.pathname).toBe('/api/v1/stories')
  expect(url.searchParams.get('q')).toBe('kiem tam van dao x')
  expect(url.searchParams.get('pageSize')).toBe('3')
})

it('API lỗi thì vẫn hiện tiêu đề và link về trang chủ', async () => {
  apiFetch.mockRejectedValue(new Error('down'))
  render(<NotFound />)
  await act(async () => {})
  expect(screen.getByText('Không tìm thấy trang')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/')
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
})

it('không có kết quả thì thử lại một lần với từ khóa bỏ từ cuối', async () => {
  const hit = { items: [{ id: '1', slug: 'kiem-tam-van-dao', title: 'Kiếm Tâm Vấn Đạo' }], page: 1, pageSize: 3, total: 1, hasMore: false }
  apiFetch.mockImplementation((u: string) => Promise.resolve(new URL(u, 'http://x').searchParams.get('q') === 'kiem tam van dao' ? hit : { ...hit, items: [], total: 0 }))
  render(<NotFound />)
  expect(await screen.findByRole('link', { name: /Kiếm Tâm Vấn Đạo/ })).toBeInTheDocument()
  expect(apiFetch).toHaveBeenCalledTimes(2)
})
