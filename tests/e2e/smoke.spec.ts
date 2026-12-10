import { expect, test } from '@playwright/test'

test('trang chủ trả 200', async ({ page }) => {
  const r = await page.goto('/')
  expect(r?.status()).toBe(200)
})
