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
    h.apiFetch.mockResolvedValueOnce([]).mockResolvedValue({ id: 's9' }) // no story with this title yet
    render(<StoryForm genres={genres} imageRemaining={1e9} author={MINH_AN} />)
    expect(screen.getByLabelText('Tên tác giả')).toHaveValue('Minh An')
    expect(screen.queryByText(/Người đọc thấy/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Nhóm' }))
    fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'Mây Trắng' } })
    expect(screen.getByText('Người đọc thấy: Nhóm Mây Trắng')).toBeInTheDocument()
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Tạo truyện' }))
    await waitFor(() => expect(h.apiFetch).toHaveBeenCalledTimes(2))
    expect(JSON.parse(h.apiFetch.mock.calls[1][2].body)).toMatchObject({ title: 'Truyện Mới', author: { kind: 'group', name: 'Mây Trắng' } })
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
  // Names copied from accounts before the length rule can break it; fixing the description must not force a rename.
  it('sửa truyện không đụng ô tác giả: không kiểm, không gửi tên; đổi thì kiểm', async () => {
    h.apiFetch.mockResolvedValue({ id: 's' })
    render(<StoryForm genres={genres} imageRemaining={1e9} storyId="s" initial={{ title: 'T', type: 'text', translated: false, genres: ['ngon-tinh'], status: 'ongoing', description: '', coverKey: null, author: { kind: 'person', name: 'A' } }} />)
    fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'B' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(screen.getByLabelText('Tên tác giả')).toHaveAccessibleDescription(/Tên tác giả dài 2–50 ký tự/)
    expect(h.apiFetch).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'A' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() => expect(h.push).toHaveBeenCalledWith('/tac-gia/truyen/s'))
    expect(JSON.parse(h.apiFetch.mock.calls[0][2].body)).not.toHaveProperty('author')
  })
})

describe('StoryForm trùng tên', () => {
  const genres = [{ slug: 'ngon-tinh', name: 'Ngôn tình' }]
  const SAME = '/api/v1/author/same-title?', CREATE = '/api/v1/author/stories'
  const twin = { id: 'x', slug: 'mua-ha', title: 'Mùa Hạ', author: { id: 'a-nhom-may', name: 'Nhóm Mây' } }
  const calls = (path: string) => h.apiFetch.mock.calls.filter(([p]) => (path === SAME ? String(p).startsWith(SAME) : p === path))
  // Answers the title check with `found`, and everything else as a created story.
  const api = (found: () => Promise<unknown>) => h.apiFetch.mockImplementation(async (p: string) => (p.startsWith(SAME) ? found() : { id: 's9' }))
  const open = () => {
    render(<StoryForm genres={genres} imageRemaining={1e9} author={{ kind: 'person', name: 'Minh An' }} />)
    fireEvent.change(screen.getByLabelText('Tên truyện'), { target: { value: 'Mùa Hạ' } })
    fireEvent.click(screen.getAllByTestId('genre-chip')[0])
  }
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  it('có truyện cùng tên: cảnh báo, chưa tạo, giữ nguyên form; Vẫn tạo thì tạo một lần', async () => {
    api(async () => [twin])
    open(); click('Tạo truyện')
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có truyện cùng tên')
    const link = screen.getByRole('link', { name: 'Mùa Hạ · Nhóm Mây' })
    expect(link).toHaveAttribute('href', '/truyen/mua-ha')
    expect(link).toHaveAttribute('target', '_blank')
    expect(new URLSearchParams(String(calls(SAME)[0][0]).split('?')[1]).get('title')).toBe('Mùa Hạ')
    expect(calls(CREATE)).toHaveLength(0)
    expect(screen.getByLabelText('Tên truyện')).toHaveValue('Mùa Hạ')
    click('Vẫn tạo')
    await waitFor(() => expect(h.push).toHaveBeenCalledWith('/tac-gia/truyen/s9'))
    expect(calls(CREATE)).toHaveLength(1)
    expect(calls(SAME)).toHaveLength(1)
  })
  it('đổi tên hoặc loại sau cảnh báo: cảnh báo mất, bấm tạo thì kiểm lại', async () => {
    api(async () => [twin])
    open(); click('Tạo truyện')
    await screen.findByRole('alert')
    click('Truyện tranh')
    expect(screen.queryByRole('alert')).toBeNull()
    click('Tạo truyện')
    await screen.findByRole('alert')
    expect(calls(SAME)).toHaveLength(2)
    fireEvent.change(screen.getByLabelText('Tên truyện'), { target: { value: 'Mùa Đông' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tạo truyện' })).toBeEnabled()
    expect(calls(CREATE)).toHaveLength(0)
  })
  it('không trùng thì tạo ngay', async () => {
    api(async () => [])
    open(); click('Tạo truyện')
    await waitFor(() => expect(h.push).toHaveBeenCalled())
    expect(calls(CREATE)).toHaveLength(1)
  })
  it('kiểm tra bị lỗi thì vẫn tạo', async () => {
    api(async () => { throw new Error('mất mạng') })
    open(); click('Tạo truyện')
    await waitFor(() => expect(h.push).toHaveBeenCalled())
    expect(calls(CREATE)).toHaveLength(1)
  })
  it('sửa truyện thì không kiểm', async () => {
    api(async () => [twin])
    render(<StoryForm genres={genres} imageRemaining={1e9} storyId="s9" initial={{ title: 'Mùa Hạ', type: 'text', translated: false, genres: ['ngon-tinh'], status: 'ongoing', description: '', coverKey: null }} />)
    click('Lưu thay đổi')
    await waitFor(() => expect(h.push).toHaveBeenCalled())
    expect(calls(SAME)).toHaveLength(0)
  })
})
