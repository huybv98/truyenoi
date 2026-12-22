import { act, render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ThemeProvider, useTheme } from '@/components/theme/ThemeProvider'

// jsdom has no matchMedia
window.matchMedia = ((q: string) => ({
  matches: false, media: q, addEventListener() {}, removeEventListener() {},
})) as unknown as typeof window.matchMedia

it('không ghi đè data-theme/data-accent do ThemeScript đặt', () => {
  localStorage.setItem('truyen-theme', 'dark')
  localStorage.setItem('truyen-accent', 'amber')
  const html = document.documentElement
  html.dataset.theme = 'dark'
  html.dataset.accent = 'amber'
  // A record whose oldValue is the preset value means the attribute was overwritten (even if restored later).
  const overwritten: string[] = []
  const mo = new MutationObserver(() => {})
  mo.observe(html, { attributes: true, attributeOldValue: true })
  render(<ThemeProvider>x</ThemeProvider>)
  for (const r of mo.takeRecords()) {
    if (r.oldValue !== html.getAttribute(r.attributeName!)) overwritten.push(`${r.attributeName} was ${r.oldValue}`)
  }
  mo.disconnect()
  expect(overwritten).toEqual([])
  expect(html.dataset.theme).toBe('dark')
  expect(html.dataset.accent).toBe('amber')
})

it('setPref/setAccent sau mount ghi localStorage và cập nhật data-theme/data-accent', () => {
  localStorage.clear()
  let api!: ReturnType<typeof useTheme>
  function Probe() {
    api = useTheme()
    return null
  }
  render(<ThemeProvider><Probe /></ThemeProvider>)
  act(() => api.setPref('dark'))
  act(() => api.setAccent('emerald'))
  expect(localStorage.getItem('truyen-theme')).toBe('dark')
  expect(localStorage.getItem('truyen-accent')).toBe('emerald')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(document.documentElement.dataset.accent).toBe('emerald')
  act(() => api.toggle())
  expect(document.documentElement.dataset.theme).toBe('light')
})
