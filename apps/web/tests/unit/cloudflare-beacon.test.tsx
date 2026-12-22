import { render, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { CloudflareBeacon } from '@/components/shell/CloudflareBeacon'

const beacon = () => document.querySelector('script[src="https://static.cloudflareinsights.com/beacon.min.js"]')
afterEach(() => beacon()?.remove())

it('có token thì chèn script Cloudflare Web Analytics với token', async () => {
  render(<CloudflareBeacon token="abc123" />)
  await waitFor(() => expect(beacon()).not.toBeNull())
  expect(JSON.parse(beacon()!.getAttribute('data-cf-beacon')!)).toEqual({ token: 'abc123' })
})

it('không có token thì không chèn gì', async () => {
  const { container } = render(<CloudflareBeacon token={undefined} />)
  await new Promise((r) => setTimeout(r, 50))
  expect(beacon()).toBeNull()
  expect(container).toBeEmptyDOMElement()
})
