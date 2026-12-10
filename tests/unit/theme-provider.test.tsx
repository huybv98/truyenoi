import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ThemeProvider } from '@/components/theme/ThemeProvider'

it('không ghi đè data-theme/data-accent do ThemeScript đặt', () => {
  localStorage.setItem('truyen-theme', 'dark')
  localStorage.setItem('truyen-accent', 'amber')
  const html = document.documentElement
  html.dataset.theme = 'dark'
  html.dataset.accent = 'amber'
  const seen: string[] = []
  const mo = new MutationObserver((recs) => {
    for (const r of recs) seen.push(`${r.attributeName}=${html.getAttribute(r.attributeName!)}`)
  })
  mo.observe(html, { attributes: true })
  render(<ThemeProvider>x</ThemeProvider>)
  seen.push(...mo.takeRecords().map((r) => `${r.attributeName}=${html.getAttribute(r.attributeName!)}`))
  mo.disconnect()
  expect(seen.filter((s) => s.endsWith('=light') || s.endsWith('=indigo'))).toEqual([])
  expect(html.dataset.theme).toBe('dark')
  expect(html.dataset.accent).toBe('amber')
})
