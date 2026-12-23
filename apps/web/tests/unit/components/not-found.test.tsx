import { act, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import NotFound from '@/app/not-found'

const apiFetch = vi.fn()
let pathname = '/truyen/kiem-tam-van-dao-x'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))

beforeEach(() => { apiFetch.mockReset(); pathname = '/truyen/kiem-tam-van-dao-x' })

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

it('trang 404 dựng sẵn (server không biết địa chỉ) vẫn hydrate không lệch rồi hiện địa chỉ thật', async () => {
  apiFetch.mockResolvedValue({ items: [], page: 1, pageSize: 3, total: 0, hasMore: false })
  // An unmatched URL is served the prerendered /_not-found HTML, where the server-side pathname is not the browser's.
  pathname = ''
  const container = document.createElement('div')
  container.innerHTML = renderToString(<NotFound />)
  document.body.append(container)
  pathname = '/khong-co-trang'
  const onRecoverableError = vi.fn()
  await act(async () => { hydrateRoot(container, <NotFound />, { onRecoverableError }) })
  expect(onRecoverableError).not.toHaveBeenCalled()
  expect(container).toHaveTextContent('/khong-co-trang')
  container.remove()
})
