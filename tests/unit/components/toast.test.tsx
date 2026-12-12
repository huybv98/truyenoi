import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from '@/components/common/Toast'

function Trigger({ message }: { message: string }) {
  const toast = useToast()
  return <button type="button" onClick={() => toast(message)}>Bấm</button>
}

const setup = () => render(<ToastProvider><Trigger message="Đã theo dõi truyện" /></ToastProvider>)
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Bấm' }))

describe('Toast', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('shows the message as a status inside the Thông báo region', () => {
    setup()
    press()
    expect(screen.getByRole('status')).toHaveTextContent('Đã theo dõi truyện')
    expect(screen.getByRole('region', { name: 'Thông báo' })).toContainElement(screen.getByRole('status'))
  })

  it('dismisses itself after 4500ms', () => {
    setup()
    press()
    act(() => { vi.advanceTimersByTime(4499) })
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1) })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('keeps at most three toasts', () => {
    setup()
    for (let i = 0; i < 4; i++) press()
    expect(screen.getAllByRole('status')).toHaveLength(3)
  })

  it('closes when Đóng is pressed', () => {
    setup()
    press()
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('still shows and auto-closes under reduced motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    setup()
    press()
    expect(screen.getByRole('status')).toHaveTextContent('Đã theo dõi truyện')
    act(() => { vi.advanceTimersByTime(4500) })
    expect(screen.queryByRole('status')).toBeNull()
  })
})
