import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BannerDialog } from '@/components/admin/BannerDialog'
import type { AdminStory } from '@truyenoi/api/types'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
const h = vi.hoisted(() => ({ compress: vi.fn(), upload: vi.fn() }))
vi.mock('@/components/author/compress', () => ({ compressImage: h.compress }))
vi.mock('@/components/author/uploadFile', () => ({ uploadFile: h.upload, errText: (e: unknown) => (e instanceof Error ? e.message : 'x') }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue({}); h.compress.mockReset(); h.upload.mockReset() })

const story = (bannerUrl: string | null) => ({ id: 's1', title: 'Kiếm Tâm', bannerUrl }) as AdminStory

it('tải lên: nén kiểu banner, tải dưới truyện, rồi gắn bằng PATCH', async () => {
  const blob = new Blob(['x'])
  h.compress.mockResolvedValue(blob)
  h.upload.mockResolvedValue('banner/abc.webp')
  const onClose = vi.fn()
  render(<BannerDialog story={story(null)} onClose={onClose} />)
  expect(screen.queryByRole('button', { name: 'Gỡ banner' })).toBeNull()
  const file = new File(['x'], 'a.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText('Ảnh mới'), { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: 'Tải lên' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(h.compress).toHaveBeenCalledWith(file, 'banner')
  expect(h.upload).toHaveBeenCalledWith('banner', blob, Number.POSITIVE_INFINITY, 's1')
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/stories/s1', expect.anything(), { method: 'PATCH', body: JSON.stringify({ bannerKey: 'banner/abc.webp' }) })
  expect(refresh).toHaveBeenCalled()
})
it('gỡ banner gửi null; lỗi máy chủ hiện ra', async () => {
  apiFetch.mockRejectedValue(new Error('Ảnh banner phải có tỉ lệ 3:1'))
  render(<BannerDialog story={story('/b.svg')} onClose={vi.fn()} />)
  expect(screen.getByRole('img', { name: 'Banner hiện tại của Kiếm Tâm' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Gỡ banner' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ảnh banner phải có tỉ lệ 3:1')
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/stories/s1', expect.anything(), { method: 'PATCH', body: JSON.stringify({ bannerKey: null }) })
})
