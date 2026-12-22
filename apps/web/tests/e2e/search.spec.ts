import { expect, test } from '@playwright/test'

test('gõ ở ô tìm của header thấy gợi ý, chọn bằng phím mở trang truyện', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Tìm kiếm' }).click()
  const box = page.getByRole('combobox', { name: 'Tìm truyện, tác giả' })
  await box.fill('kiem tam')
  await expect(page.getByRole('option', { name: /Kiếm Tâm Vấn Đạo/ })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Xem tất cả kết quả' })).toBeVisible()
  await box.press('ArrowDown')
  await box.press('Enter')
  await expect(page).toHaveURL(/\/truyen\/kiem-tam-van-dao$/)
})

test('Enter khi chưa chọn gợi ý mở khám phá với từ khóa', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Tìm kiếm' }).click()
  const box = page.getByRole('combobox', { name: 'Tìm truyện, tác giả' })
  await box.fill('kiem')
  await box.press('Enter')
  await expect(page).toHaveURL(/\/kham-pha\?q=kiem$/)
  await expect(page.getByPlaceholder('Tìm theo từ khóa…')).toHaveValue('kiem')
})
