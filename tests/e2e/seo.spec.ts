import { expect, test } from '@playwright/test'

test('trang truyện có title và canonical', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao'); await expect(page).toHaveTitle(/Kiếm Tâm Vấn Đạo/)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:3000/truyen/kiem-tam-van-dao')
})
test('sitemap có truyện', async ({ request }) => {
  const t = await (await request.get('/sitemap.xml')).text(); expect(t).toContain('/truyen/kiem-tam-van-dao')
})
test('trang cá nhân không cho index', async ({ page }) => {
  await page.goto('/tu-truyen'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})
