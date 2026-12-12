import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TOAST_FAILED, ToastProvider, useToast } from '@/components/common/Toast'

function Trigger({ message }: { message: string }) {
  const toast = useToast()
  return <button type="button" onClick={() => toast(message)}>Bấm</button>
}
function ErrorTrigger() {
  const toast = useToast()
  return <button type="button" onClick={() => toast(TOAST_FAILED, 'error')}>Lỗi</button>
}

const setup = () => render(<ToastProvider><Trigger message="Đã theo dõi truyện" /></ToastProvider>)
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Bấm' }))
const region = () => screen.getByRole('region', { name: 'Thông báo' })
// Every visible toast has its own close button.
const shown = () => screen.queryAllByRole('button', { name: 'Đóng' })

describe('Toast', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('shows the message inside the Thông báo region', () => {
    setup()
    press()
    expect(within(region()).getByText('Đã theo dõi truyện')).toBeInTheDocument()
  })

  // A live region inserted together with its text is often not read out; it must already be in the page.
  it('announces through a status region that exists before any toast', () => {
    setup()
    const live = screen.getByRole('status')
    expect(live).toBeEmptyDOMElement()
    press()
    expect(live).toHaveTextContent('Đã theo dõi truyện')
    expect(shown()).toHaveLength(1)
  })

  it('announces the same message again when it repeats', () => {
    setup()
    const live = screen.getByRole('status')
    press()
    const first = live.textContent
    press()
    expect(live.textContent).not.toBe(first)
    expect(live).toHaveTextContent('Đã theo dõi truyện')
  })

  it('announces an error as an alert', () => {
    render(<ToastProvider><ErrorTrigger /></ToastProvider>)
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    fireEvent.click(screen.getByRole('button', { name: 'Lỗi' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Không thực hiện được')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  // A taller region would block clicks on the page just above the toast.
  it('region is only as tall as one toast', () => {
    setup()
    press()
    expect(region().style.height).toBe('56px')
  })

  it('dismisses itself after 4500ms', () => {
    setup()
    press()
    act(() => { vi.advanceTimersByTime(4499) })
    expect(shown()).toHaveLength(1)
    act(() => { vi.advanceTimersByTime(1) })
    expect(shown()).toHaveLength(0)
  })

  it('keeps at most three toasts', () => {
    setup()
    for (let i = 0; i < 4; i++) press()
    expect(shown()).toHaveLength(3)
  })

  it('closes when Đóng is pressed', () => {
    setup()
    press()
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(shown()).toHaveLength(0)
  })

  it('still shows and auto-closes under reduced motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    setup()
    press()
    expect(within(region()).getByText('Đã theo dõi truyện')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(4500) })
    expect(shown()).toHaveLength(0)
  })
})
