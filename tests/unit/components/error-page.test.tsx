import { fireEvent, render, screen } from '@testing-library/react'
import ErrorPage from '@/app/error'

it('nút thử lại gọi retry', () => {
  const retry = vi.fn()
  render(<ErrorPage error={new Error("x")} retry={retry} />)
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(retry).toHaveBeenCalledOnce()
})
