import { expect, test } from '@playwright/test'
import { SITE_URL } from './roles'

test('trang truyện có title và canonical', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao'); await expect(page).toHaveTitle(/Kiếm Tâm Vấn Đạo/)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE_URL}/truyen/kiem-tam-van-dao`)
})
test('sitemap có truyện', async ({ request }) => {
  const t = await (await request.get('/sitemap.xml')).text(); expect(t).toContain('/truyen/kiem-tam-van-dao')
})
test('trang cá nhân không cho index', async ({ page }) => {
  await page.goto('/tu-truyen'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})

test('trang nghe có title, bình luận không index', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/305'); await expect(page).toHaveTitle(/Kiếm Tâm Vấn Đạo/)
  await page.goto('/truyen/kiem-tam-van-dao/binh-luan'); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})
