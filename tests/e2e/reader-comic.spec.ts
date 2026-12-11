import { expect, test } from '@playwright/test'

test('ảnh tải khi cuộn tới', async ({ page }) => {
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await expect(page.locator('[data-testid=comic-page] img').first()).toHaveAttribute('loading', 'lazy')
})
test('app: chạm 2 lần, thanh dưới có 3 công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app')
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByTestId('reader-body').dblclick()
  for (const n of ['Mục lục', 'Cài đặt đọc', 'Bình luận']) await expect(page.getByRole('button', { name: n })).toBeVisible()
})
test('lật trang bị khóa (P1)', async ({ page }, info) => {
  test.skip(info.project.name !== 'web')
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
  await page.getByRole('button', { name: 'Cài đặt đọc' }).click()
  await expect(page.getByRole('button', { name: /Lật trang/ })).toBeDisabled()
})
test('cuối chương gắn tải trước 3 ảnh chương sau', async ({ page }) => {
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByTestId('reader-body').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(page.locator('link[rel=prefetch][as=image]')).toHaveCount(3)
})
