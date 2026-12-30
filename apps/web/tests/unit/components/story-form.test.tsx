import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StoryForm } from '@/components/author/StoryForm'

const h = vi.hoisted(() => ({ apiFetch: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push, refresh: vi.fn() }) }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => h.apiFetch(...a) }))
beforeEach(() => {
  h.apiFetch.mockReset(); h.push.mockReset()
  // Radix sizes the hidden form input of StoryForm's checkbox; jsdom has no ResizeObserver.
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => { vi.unstubAllGlobals() })

describe('StoryForm tên tác giả', () => {
  const genres = [{ slug: 'ngon-tinh', name: 'Ngôn tình' }]
  const MINH_AN = { kind: 'person' as const, name: 'Minh An' }
  const fill = () => {
    fireEvent.change(screen.getByLabelText('Tên truyện'), { target: { value: 'Truyện Mới' } })
    fireEvent.click(screen.getAllByTestId('genre-chip')[0])
  }
  it('tạo truyện: điền sẵn tên mặc định, đổi sang nhóm thì gửi kind group', async () => {
    h.apiFetch.mockResolvedValue({ id: 's9' })
    render(<StoryForm genres={genres} imageRemaining={1e9} author={MINH_AN} />)
    expect(screen.getByLabelText('Tên tác giả')).toHaveValue('Minh An')
    expect(screen.queryByText(/Người đọc thấy/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Nhóm' }))
    fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'Mây Trắng' } })
    expect(screen.getByText('Người đọc thấy: Nhóm Mây Trắng')).toBeInTheDocument()
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Tạo truyện' }))
    await waitFor(() => expect(h.apiFetch).toHaveBeenCalled())
    expect(JSON.parse(h.apiFetch.mock.calls[0][2].body)).toMatchObject({ title: 'Truyện Mới', author: { kind: 'group', name: 'Mây Trắng' } })
  })
  it('tên quá ngắn: báo ở ô, không gửi', () => {
    render(<StoryForm genres={genres} imageRemaining={1e9} author={{ kind: 'person', name: '' }} />)
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Tạo truyện' }))
    expect(screen.getByLabelText('Tên tác giả')).toHaveAccessibleDescription(/Tên tác giả dài 2–50 ký tự/)
    expect(h.apiFetch).not.toHaveBeenCalled()
  })
  it('sửa truyện: hiện tác giả của truyện', () => {
    render(<StoryForm genres={genres} imageRemaining={1e9} storyId="s" initial={{ title: 'T', type: 'text', translated: false, genres: [], status: 'ongoing', description: '', coverKey: null, author: { kind: 'group', name: 'Mây Trắng' } }} />)
    expect(screen.getByRole('button', { name: 'Nhóm' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Tên tác giả')).toHaveValue('Mây Trắng')
  })
})
