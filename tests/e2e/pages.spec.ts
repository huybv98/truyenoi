import { expect, test } from '@playwright/test'

// auth.spec.ts requires guests to be redirected from /tu-truyen, so these library tests sign in first.
test.describe('tủ truyện', () => {
test.beforeEach(async ({ context }) => { await context.addCookies([{ name: 'mock_role', value: 'reader', url: 'http://localhost:3100' }]) })
test('tủ truyện 2 tab có số, dòng không có nút', async ({ page }) => {
  await page.goto('/tu-truyen'); await expect(page.getByRole('tab', { name: /Đang đọc \(\d+\)/ })).toBeVisible()
  await expect(page.getByTestId('library-row').first().getByRole('button')).toHaveCount(0)
})
test('tủ truyện của người đăng nhập có dòng, bấm cả dòng mở truyện', async ({ page }) => {
  await page.goto('/tu-truyen')
  const row = page.getByTestId('library-row').first()
  await expect(row).toBeVisible()
  await expect(row.getByRole('button')).toHaveCount(0)
  await row.click(); await expect(page).toHaveURL(/\/truyen\//)
})
})
test('đổi màu nhấn ở Tôi', async ({ page }) => {
  await page.goto('/toi'); await page.getByRole('button', { name: 'Xanh ngọc' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'emerald')
})
test('404 tiếng Việt', async ({ page }) => {
  const r = await page.goto('/truyen/khong-co-truyen-nay'); expect(r?.status()).toBe(404)
  await expect(page.getByText('Không tìm thấy trang')).toBeVisible()
})
