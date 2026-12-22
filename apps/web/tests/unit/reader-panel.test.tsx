import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { ReaderPanel } from '@/components/reader/ReaderShell'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Mở</button>
      {open && <ReaderPanel title="Mục lục" onClose={() => setOpen(false)}><button type="button">Trong</button><input aria-label="Số chương" /><a href="#x">Liên kết</a></ReaderPanel>}
    </div>
  )
}

it('là hộp thoại modal có tên, focus vào trong khi mở', async () => {
  render(<Harness />)
  await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
  const d = screen.getByRole('dialog', { name: 'Mục lục' })
  expect(d.getAttribute('aria-modal')).toBe('true')
  expect(d.contains(document.activeElement)).toBe(true)
})
it('mở ra thì focus ở khung hộp thoại, không nhảy vào ô nhập (tránh bật bàn phím ảo)', async () => {
  render(<Harness />)
  await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
  expect(document.activeElement).toBe(screen.getByRole('dialog'))
})
it('Tab không thoát khỏi hộp thoại', async () => {
  render(<Harness />)
  await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
  const d = screen.getByRole('dialog')
  for (let i = 0; i < 5; i++) { await userEvent.tab(); expect(d.contains(document.activeElement)).toBe(true) }
  for (let i = 0; i < 5; i++) { await userEvent.tab({ shift: true }); expect(d.contains(document.activeElement)).toBe(true) }
})
it('Escape đóng và trả focus về nút đã mở', async () => {
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Mở' })
  opener.focus(); await userEvent.click(opener)
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  // Radix restores focus on a timer after unmount.
  await waitFor(() => expect(document.activeElement).toBe(opener))
})
