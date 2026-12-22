import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ReaderShell } from '@/components/reader/ReaderShell'

// Server render and hydration: useMediaQuery is still false on a desktop, so the app's bottom bar is in the HTML.
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }))

it('thanh công cụ dưới của app ẩn bằng CSS ở màn rộng, kể cả trước khi hydrate', () => {
  render(
    <ReaderShell title="T" progressText="Chương 1/2" backHref="/truyen/x" tools={[{ key: 'toc', label: 'Mục lục', icon: null, onSelect() {} }]} panels={null} bg="#fff" fg="#000">
      <p>nội dung</p>
    </ReaderShell>,
  )
  // Otherwise a desktop click before hydration lands on this bar's buttons, which hydration then replaces with the tool rail.
  expect(screen.getByRole('button', { name: 'Mục lục' }).closest('footer')).toHaveClass('md:hidden')
})
