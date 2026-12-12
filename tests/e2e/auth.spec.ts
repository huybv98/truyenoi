import { expect, test } from '@playwright/test'

test('khách vào tủ truyện thì sang đăng nhập rồi quay lại', async ({ page }) => {
  await page.goto('/tu-truyen')
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Ftu-truyen/)
  await page.getByLabel('Email').fill('a@b.c')
  await page.getByLabel('Mật khẩu').fill('x')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL('/tu-truyen')
  await expect(page.getByRole('heading', { name: 'Tủ truyện' })).toBeVisible()
})

test('đăng nhập thiếu mật khẩu hiện lỗi', async ({ page }) => {
  await page.goto('/dang-nhap')
  await page.getByLabel('Email').fill('a@b.c')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByText('Vui lòng nhập email và mật khẩu')).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue('a@b.c')
})

test('quên mật khẩu chỉ hiện xác nhận', async ({ page }) => {
  await page.goto('/quen-mat-khau')
  await page.getByLabel('Email').fill('a@b.c')
  await page.getByRole('button', { name: 'Gửi liên kết' }).click()
  await expect(page.getByRole('status')).toContainText('a@b.c')
})

test('đăng ký có ô tên hiển thị', async ({ page }) => {
  await page.goto('/dang-ky')
  await expect(page.getByLabel('Tên hiển thị')).toBeVisible()
})

test('liên kết đặt lại mật khẩu thiếu token gợi ý gửi lại', async ({ page }) => {
  await page.goto('/dat-lai-mat-khau')
  await expect(page.getByRole('link', { name: 'Gửi lại liên kết' })).toBeVisible()
})
