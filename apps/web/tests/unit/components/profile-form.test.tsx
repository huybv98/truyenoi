import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { StoryAuthor } from '@truyenoi/api/types'
import { ProfileForm } from '@/components/me/ProfileForm'

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch }))
beforeEach(() => { apiFetch.mockReset(); apiFetch.mockResolvedValue({ name: 'Minh An', avatarUrl: '/a.webp' }) })

const show = (author?: StoryAuthor | null) => render(<ProfileForm name="Minh An" avatarUrl="/a.webp" author={author} />)
const sent = async () => { await waitFor(() => expect(apiFetch).toHaveBeenCalled()); return JSON.parse(apiFetch.mock.calls[0][2].body) as unknown }
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))

it('tài khoản không đăng truyện: không có ô tên tác giả và không gửi trường đó', async () => {
  show()
  expect(screen.queryByLabelText('Tên tác giả')).toBeNull()
  save()
  expect(await sent()).toEqual({ name: 'Minh An' })
})
it('đặt tên nhóm mặc định', async () => {
  show(null)
  fireEvent.click(screen.getByRole('button', { name: 'Nhóm' }))
  fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'Gió Bắc' } })
  save()
  expect(await sent()).toEqual({ name: 'Minh An', author: { kind: 'group', name: 'Gió Bắc' } })
})
it('để trống thì gỡ tên mặc định', async () => {
  show({ kind: 'group', name: 'Gió Bắc' })
  fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: ' ' } })
  save()
  expect(await sent()).toEqual({ name: 'Minh An', author: null })
})
it('tên quá ngắn: báo ở ô, không gửi', () => {
  show(null)
  fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'a' } })
  save()
  expect(screen.getByLabelText('Tên tác giả')).toHaveAccessibleDescription(/Tên tác giả dài 2–50 ký tự/)
  expect(apiFetch).not.toHaveBeenCalled()
})
it('gỡ ảnh không đụng tới tên tác giả đang gõ dở', async () => {
  show({ kind: 'group', name: 'Gió Bắc' })
  fireEvent.change(screen.getByLabelText('Tên tác giả'), { target: { value: 'Đang gõ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gỡ ảnh' }))
  expect(await sent()).toEqual({ avatarKey: null })
  expect(screen.getByLabelText('Tên tác giả')).toHaveValue('Đang gõ')
})
