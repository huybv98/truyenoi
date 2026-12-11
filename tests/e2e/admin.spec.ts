import { expect, test } from '@playwright/test'

test('reader vào quản trị bị đưa về trang chủ', async ({ page, context }) => {
  await context.addCookies([{ name: 'mock_role', value: 'reader', url: 'http://localhost:3100' }])
  await page.goto('/quan-tri'); await expect(page).toHaveURL('/')
})
test.describe('quản trị', () => {
  test.beforeEach(async ({ context }) => { await context.addCookies([{ name: 'mock_role', value: 'admin', url: 'http://localhost:3100' }]) })
  test('admin thấy 3 thanh dung lượng', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByText(/Cloudflare R2/)).toBeVisible(); await expect(page.getByText(/Database \(Neon\)/)).toBeVisible()
    await expect(page.getByText(/Worker/)).toBeVisible()
    await expect(page.getByRole('progressbar')).toHaveCount(3)
  })
  test('bảng người dùng có nút cấp quyền tác giả', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByRole('heading', { name: 'Người dùng' })).toBeVisible()
    await expect(page.getByRole('button', { name: /(Cấp|Thu) quyền tác giả/ }).first()).toBeVisible()
  })
  test('gộp truyện trùng hỏi xác nhận, hủy thì không đổi', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByRole('heading', { name: 'Truyện có thể bị trùng' })).toBeVisible()
    await page.getByRole('button', { name: 'Gộp' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Hủy' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Gộp' }).first()).toBeVisible()
  })
  test('không có chân trang ở khu quản trị', async ({ page }) => { await page.goto('/quan-tri'); await expect(page.locator('footer')).toHaveCount(0) })
})
