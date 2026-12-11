import { fireEvent, render, screen } from '@testing-library/react'
import { AuthForm } from '@/components/auth/AuthForm'
import { ForgotForm } from '@/components/auth/ForgotForm'

vi.mock('@/app/(site)/auth-actions', () => ({ signIn: vi.fn() }))

it('ForgotForm: vùng status có sẵn và rỗng, rồi mới được điền', () => {
  render(<ForgotForm />)
  const status = screen.getByRole('status')
  expect(status).toBeEmptyDOMElement()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } })
  fireEvent.submit(status.closest('form')!)
  expect(screen.getByRole('status')).toBe(status)
  expect(status).toHaveTextContent('a@b.c')
})
it('AuthForm: vùng alert có sẵn và rỗng; nút Google bị khóa', () => {
  render(<AuthForm mode="login" next="/" />)
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  expect(screen.getByRole('button', { name: /Google/ })).toBeDisabled()
})
