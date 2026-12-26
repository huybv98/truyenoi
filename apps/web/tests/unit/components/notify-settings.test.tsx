import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NotifySettings } from '@/components/me/NotifySettings'
import type { NotifySettings as Settings } from '@truyenoi/api/types'

const client = vi.hoisted(() => ({ readPushState: vi.fn(), enablePush: vi.fn(), disablePush: vi.fn() }))
vi.mock('@/lib/push-client', () => client)
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
const toast = vi.fn()
vi.mock('@/components/common/Toast', () => ({ useToast: () => toast, TOAST_FAILED: 'Có lỗi' }))

const initial: Settings = { kinds: ['new_chapter', 'reply', 'system'], emailDigest: false, emailVerified: true, emailAvailable: true, appPushAvailable: false }
const show = (o: Partial<Parameters<typeof NotifySettings>[0]> = {}) =>
  render(<NotifySettings userId="u1" email="an@example.com" initial={initial} pushKey="KEY" emailAvailable {...o} />)
const pushSwitch = () => screen.queryByRole('switch', { name: /Thông báo trên thiết bị này/ })
const mailSwitch = () => screen.queryByRole('switch', { name: /Email tóm tắt mỗi ngày/ })
const box = (name: string) => screen.getByRole('checkbox', { name })

beforeEach(() => {
  client.readPushState.mockReset().mockResolvedValue('off')
  client.enablePush.mockReset().mockResolvedValue('on')
  client.disablePush.mockReset().mockResolvedValue(undefined)
  apiFetch.mockReset().mockImplementation(async (_p: string, _s: unknown, init: { body: string }) => ({ ...initial, ...JSON.parse(init.body) }))
  toast.mockReset()
})

describe('dòng push', () => {
  it.each([
    ['ios-install', 'Trên iPhone, hãy bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở Truyện Ơi từ đó để bật.'],
    ['unsupported', 'Trình duyệt này không hỗ trợ thông báo đẩy.'],
  ])('%s: chỉ có lời giải thích, không có công tắc', async (state, text) => {
    client.readPushState.mockResolvedValue(state)
    show()
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(pushSwitch()).toBeNull()
  })
  it('đã chặn quyền: công tắc khóa kèm cách mở lại', async () => {
    client.readPushState.mockResolvedValue('denied')
    show()
    expect(await screen.findByText('Bạn đã chặn thông báo. Mở cài đặt trang của trình duyệt để cho phép.')).toBeInTheDocument()
    expect(pushSwitch()).toBeDisabled()
  })
  it('đang đọc tình trạng thì khóa; mở trang không tự xin quyền', async () => {
    show()
    expect(pushSwitch()).toBeDisabled()
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    expect(client.enablePush).not.toHaveBeenCalled()
  })
  it('bật rồi tắt', async () => {
    show()
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    fireEvent.click(pushSwitch()!)
    await waitFor(() => expect(pushSwitch()).toBeChecked())
    expect(client.enablePush).toHaveBeenCalledExactlyOnceWith('KEY', 'u1')
    fireEvent.click(pushSwitch()!)
    await waitFor(() => expect(pushSwitch()).not.toBeChecked())
    expect(client.disablePush).toHaveBeenCalledOnce()
  })
  it('đóng hộp xin quyền mà không chọn: vẫn Tắt, không báo lỗi, bấm lại được', async () => {
    client.enablePush.mockResolvedValue('off')
    show()
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    fireEvent.click(pushSwitch()!)
    await waitFor(() => expect(client.enablePush).toHaveBeenCalledOnce())
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    expect(pushSwitch()).not.toBeChecked()
    expect(toast).not.toHaveBeenCalled()
  })
  it('bật lỗi: vẫn Tắt và báo lỗi', async () => {
    client.enablePush.mockRejectedValue(new Error('Không kết nối được máy chủ'))
    show()
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    fireEvent.click(pushSwitch()!)
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Không kết nối được máy chủ', 'error'))
    expect(pushSwitch()).not.toBeChecked()
  })
})

describe('dòng email và loại thông báo', () => {
  it('bật email: chỉ gửi emailDigest', async () => {
    show()
    expect(screen.getByText('Gửi tới an@example.com khi có thông báo chưa đọc.')).toBeInTheDocument()
    fireEvent.click(mailSwitch()!)
    await waitFor(() => expect(mailSwitch()).toBeChecked())
    expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/me/notify-settings')
    expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'PUT', body: JSON.stringify({ emailDigest: true }) })
  })
  it('email chưa xác minh: khóa, có cách xác minh', () => {
    show({ initial: { ...initial, emailVerified: false } })
    expect(mailSwitch()).toBeDisabled()
    expect(screen.getByText(/Email chưa được xác minh\. Đặt lại mật khẩu qua email một lần để xác minh\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đặt lại mật khẩu' })).toHaveAttribute('href', '/quen-mat-khau')
  })
  it('bỏ chọn một loại: gửi các loại còn lại; bỏ hết cũng được', async () => {
    show({ initial: { ...initial, kinds: ['reply', 'system'] } })
    expect(box('Chương mới')).not.toBeChecked()
    fireEvent.click(box('Hệ thống'))
    await waitFor(() => expect(box('Hệ thống')).not.toBeChecked())
    expect(JSON.parse(apiFetch.mock.calls[0][2].body)).toEqual({ kinds: ['reply'] })
    fireEvent.click(box('Trả lời bình luận'))
    await waitFor(() => expect(box('Trả lời bình luận')).not.toBeChecked())
    expect(JSON.parse(apiFetch.mock.calls[1][2].body)).toEqual({ kinds: [] })
  })
  it('lưu lỗi: công tắc và ô chọn giữ trạng thái cũ, báo lỗi', async () => {
    apiFetch.mockRejectedValue(new Error('Hỏng'))
    show()
    fireEvent.click(mailSwitch()!)
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Hỏng', 'error'))
    expect(mailSwitch()).not.toBeChecked()
    fireEvent.click(box('Hệ thống'))
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2))
    expect(box('Hệ thống')).toBeChecked()
  })
})

describe('ẩn phần chưa cấu hình', () => {
  it('thiếu khóa VAPID: không có dòng push', () => {
    show({ pushKey: null })
    expect(pushSwitch()).toBeNull()
    expect(mailSwitch()).not.toBeNull()
    expect(client.readPushState).not.toHaveBeenCalled()
  })
  it('thiếu SMTP: không có dòng email', async () => {
    show({ emailAvailable: false })
    await waitFor(() => expect(pushSwitch()).toBeEnabled())
    expect(mailSwitch()).toBeNull()
  })
  it('thiếu cả hai: không hiện khung', () => {
    const { container } = show({ pushKey: null, emailAvailable: false })
    expect(container).toBeEmptyDOMElement()
  })
})
