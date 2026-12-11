import { expect, test } from '@playwright/test'

test('màn nghe đủ nút', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/305')
  for (const n of ['Chương trước', 'Lùi 15 giây', 'Phát', 'Tới 15 giây', 'Chương sau']) await expect(page.getByRole('button', { name: n })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Tua audio' })).toBeVisible()
})
test('chương không có audio là 404', async ({ page }) => {
  const r = await page.goto('/truyen/hai-tac-bien-suong/nghe/1')
  expect(r?.status()).toBe(404)
})
test('tốc độ và hẹn giờ đổi nhãn, bình luận dẫn tới chương', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/305')
  await page.getByRole('button', { name: /Tốc độ/ }).click()
  await expect(page.getByRole('button', { name: 'Tốc độ 1.25x' })).toBeVisible()
  await page.getByRole('button', { name: /Hẹn giờ/ }).click()
  await expect(page.getByRole('button', { name: "Hẹn giờ: 15'" })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bình luận' })).toHaveAttribute('href', '/truyen/kiem-tam-van-dao/binh-luan?chapter=305')
})
test('chương trước/sau bỏ qua chương không có audio', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/306')
  await page.getByRole('button', { name: 'Chương sau' }).click()
  await expect(page).toHaveURL(/\/nghe\/308$/)
})
