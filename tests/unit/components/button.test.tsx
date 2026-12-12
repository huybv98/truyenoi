import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Button } from '@/components/ui/button'

// The "+ Chương mới" button on /tac-gia rendered dark text on the accent fill
// because the sm size's text-body erased the variant's text color.
it('small primary button keeps its text color and size', () => {
  render(<Button size="sm">Chương mới</Button>)
  const cls = screen.getByRole('button', { name: 'Chương mới' }).className
  expect(cls).toContain('text-primary-foreground')
  expect(cls).toContain('text-body')
})
