import { expect, test } from '@playwright/test'

test('cài được lên màn hình chính: manifest, icon, service worker không cache', async ({ page, playwright, baseURL }) => {
  // A guest installs from the login page too, so the manifest and its icons sit outside the login wall.
  const guest = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  try {
    const res = await guest.get('/manifest.webmanifest')
    expect(res.status()).toBe(200)
    const m = await res.json()
    expect(m).toMatchObject({ name: 'Truyện Ơi', display: 'standalone', start_url: '/' })
    for (const icon of m.icons as { src: string }[]) {
      const r = await guest.get(icon.src)
      expect(r.status(), icon.src).toBe(200)
      expect(r.headers()['content-type'], icon.src).toBe('image/png')
    }
    expect((await guest.get('/sw.js')).status()).toBe(200)

    await page.goto('/')
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /\/manifest\.webmanifest/)
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Truyện Ơi')
    const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
    expect((await guest.get(apple!)).status()).toBe(200)
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL)).toMatch(/\/sw\.js$/)
    expect(await page.evaluate(() => caches.keys())).toEqual([])
  } finally {
    await guest.dispose()
  }
})
