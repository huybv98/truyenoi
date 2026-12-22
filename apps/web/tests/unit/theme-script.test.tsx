import { render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { ThemeScript } from '@/components/theme/ThemeScript'

afterEach(() => { vi.unstubAllGlobals() })

it('trên server xuất script chạy được để đặt theme trước lần vẽ đầu', () => {
  vi.stubGlobal('window', undefined)
  const html = renderToString(<ThemeScript />)
  expect(html).toContain('type="text/javascript"')
  expect(html).toContain('localStorage')
})

it('render phía client (vd. 404 trong layout lồng) không tạo script chạy được, tránh cảnh báo của React', () => {
  const { container } = render(<ThemeScript />)
  expect(container.querySelector('script')).toHaveAttribute('type', 'text/plain')
})
