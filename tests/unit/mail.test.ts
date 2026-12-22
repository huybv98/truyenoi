// @vitest-environment node
import { isRecipientRejected, sendMail } from '@/server/mail'

vi.mock('@/server/env', () => ({ serverEnv: () => ({ smtp: undefined }) }))

it('không có SMTP thì ghi log người nhận, tiêu đề, nội dung', async () => {
  const log = vi.spyOn(console, 'info').mockImplementation(() => {})
  try {
    await sendMail({ to: 'a@example.com', subject: 'Chào', text: 'Nội dung' })
    expect(log).toHaveBeenCalledExactlyOnceWith('[mail]', 'a@example.com', 'Chào', 'Nội dung')
  } finally {
    log.mockRestore()
  }
})
it('chỉ lỗi từ chối người nhận mới tính là địa chỉ hỏng', () => {
  const err = (code: string, command: string) => Object.assign(new Error('x'), { code, command })
  expect(isRecipientRejected(err('EENVELOPE', 'RCPT TO'))).toBe(true)
  expect([err('EENVELOPE', 'MAIL FROM'), err('EAUTH', 'AUTH PLAIN'), err('ECONNECTION', 'CONN'), new Error('x'), null, 'x'].map(isRecipientRejected)).toEqual(Array(6).fill(false))
})
