// @vitest-environment node
import { sendMail } from '@/server/mail'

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
