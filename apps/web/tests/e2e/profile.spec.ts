import { expect, test } from '@playwright/test'

// Renames the shared reader account (mock: u1, every role), so it runs alone in web-duyet after the other specs and
// restores the name and picture at the end.
test('sửa hồ sơ: đổi tên hiển thị, đặt rồi gỡ ảnh đại diện', async ({ page }) => {
  await page.goto('/toi')
  const original = (await (await page.request.get('/api/v1/me')).json()).name as string
  try {
    await page.getByRole('link', { name: 'Sửa hồ sơ' }).click()
    await expect(page).toHaveURL(/\/toi\/ho-so$/)
    const field = page.getByLabel('Tên hiển thị')
    await field.fill('a')
    await page.getByRole('button', { name: 'Lưu' }).click()
    await expect(page.getByText('Tên hiển thị dài 2–50 ký tự')).toBeVisible()
    await field.fill(`${original} E2E`)
    // A 400x300 PNG drawn in the page: the form cuts it square and encodes a 256px WebP, as with a real photo.
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas')
      Object.assign(c, { width: 400, height: 300 })
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#a73'; ctx.fillRect(0, 0, 400, 300)
      return c.toDataURL('image/png').split(',')[1]
    })
    await page.getByLabel('Ảnh đại diện').setInputFiles({ name: 'mat.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
    await page.getByRole('button', { name: 'Lưu' }).click()
    await expect(page.getByRole('status')).toHaveText('Đã lưu hồ sơ.')
    await expect(page.getByRole('button', { name: 'Gỡ ảnh' })).toBeVisible()

    await page.goto('/toi')
    await expect(page.getByText(`${original} E2E`, { exact: true })).toBeVisible()
    await page.goto('/toi/ho-so')
    await page.getByRole('button', { name: 'Gỡ ảnh' }).click()
    await expect(page.getByRole('status')).toHaveText('Đã gỡ ảnh đại diện.')
    await expect(page.getByRole('button', { name: 'Gỡ ảnh' })).toHaveCount(0)
  } finally {
    expect((await page.request.patch('/api/v1/me', { data: { name: original, avatarKey: null } })).status()).toBe(200)
  }
})
