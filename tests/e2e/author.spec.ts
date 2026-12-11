import { expect, test } from '@playwright/test'

test.describe('khu tác giả', () => {
  test.beforeEach(async ({ context }) => { await context.addCookies([{ name: 'mock_role', value: 'author', url: 'http://localhost:3100' }]) })
  test('đăng chương: soạn, xem trước, nút đăng', async ({ page }) => {
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi'); await page.getByLabel('Tên chương').fill('Gió nổi')
    await page.getByRole('button', { name: 'Xem trước' }).first().click(); await expect(page.getByText('Chương chưa được đăng')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible()
  })
  test('thể loại tối đa 4', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi'); const chips = page.getByTestId('genre-chip')
    for (let i = 0; i < 5; i++) await chips.nth(i).click()
    await expect(page.locator('[data-testid=genre-chip][aria-pressed=true]')).toHaveCount(4)
  })
  test('khung dung lượng có Ảnh và Audio', async ({ page }) => { await page.goto('/tac-gia'); await expect(page.getByText('Ảnh')).toBeVisible(); await expect(page.getByText('Audio')).toBeVisible() })
})
