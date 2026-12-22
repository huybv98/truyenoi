import { expect, test } from '@playwright/test'
import { BACKEND, SEED_LOGINS, SEED_PASSWORD } from './roles'

// The config signs every context in as the reader; this file is about guests.
test.use({ storageState: { cookies: [], origins: [] } })

test('khách mở trang nào cũng sang đăng nhập', async ({ page }) => {
  for (const [path, next] of [['/', ''], ['/kham-pha', '?next=%2Fkham-pha'], ['/truyen/kiem-tam-van-dao', '?next=%2Ftruyen%2Fkiem-tam-van-dao'], ['/truyen/kiem-tam-van-dao/chuong/1', '?next=%2Ftruyen%2Fkiem-tam-van-dao%2Fchuong%2F1']]) {
    await page.goto(path)
    await expect(page, path).toHaveURL(`/dang-nhap${next}`)
  }
})

test('phiên không còn hợp lệ cũng sang đăng nhập', async ({ page, context, baseURL }) => {
  // The cookie exists, so only the server-side session check can catch it.
  await context.addCookies([BACKEND ? { name: 'better-auth.session_token', value: 'het-han', url: baseURL! } : { name: 'mock_role', value: 'khong-co', url: baseURL! }])
  await page.goto('/tu-truyen')
  await expect(page).toHaveURL(/\/dang-nhap/)
})

test('màn đăng nhập không có menu và footer của trang', async ({ page }) => {
  await page.goto('/dang-nhap')
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Chính' })).toHaveCount(0)
  await expect(page.getByRole('contentinfo')).toHaveCount(0)
})

test('robots chặn mọi trang, không còn sitemap', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toMatch(/Disallow: \/\s*$/m)
  expect((await request.get('/sitemap.xml')).status()).toBe(404)
})

test('khách vào tủ truyện thì sang đăng nhập rồi quay lại', async ({ page }) => {
  test.skip(BACKEND, 'mật khẩu bất kỳ chỉ đăng nhập được với dữ liệu giả; bản backend ở test dưới')
  await page.goto('/tu-truyen')
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Ftu-truyen/)
  await page.getByLabel('Email').fill('a@b.c')
  await page.getByLabel('Mật khẩu').fill('x')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL('/tu-truyen')
  await expect(page.getByRole('heading', { name: 'Tủ truyện' })).toBeVisible()
})
test('backend: khách vào tủ truyện, đăng nhập tài khoản seed rồi quay lại', async ({ page }, info) => {
  test.skip(!BACKEND, 'đăng nhập bằng Better Auth chỉ có khi MOCK=0')
  test.skip(info.project.name !== 'app', 'Better Auth cho 3 lần đăng nhập mỗi 10 giây; một project là đủ')
  await page.goto('/tu-truyen')
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Ftu-truyen/)
  await page.getByLabel('Email').fill(SEED_LOGINS.reader)
  await page.getByLabel('Mật khẩu').fill(SEED_PASSWORD)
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
  test.skip(BACKEND, 'Better Auth từ chối a@b.c (đuôi miền 1 ký tự); bản backend ở test dưới')
  await page.goto('/quen-mat-khau')
  await page.getByLabel('Email').fill('a@b.c')
  await page.getByRole('button', { name: 'Gửi liên kết' }).click()
  await expect(page.getByRole('status')).toContainText('a@b.c')
})
test('backend: quên mật khẩu với email chưa đăng ký vẫn chỉ hiện xác nhận', async ({ page }) => {
  test.skip(!BACKEND, 'gửi liên kết bằng Better Auth chỉ có khi MOCK=0')
  await page.goto('/quen-mat-khau')
  await page.getByLabel('Email').fill('chua-dang-ky@example.com')
  await page.getByRole('button', { name: 'Gửi liên kết' }).click()
  await expect(page.getByRole('status')).toContainText('chua-dang-ky@example.com')
})

test('đăng ký có ô tên hiển thị', async ({ page }) => {
  await page.goto('/dang-ky')
  await expect(page.getByLabel('Tên hiển thị')).toBeVisible()
})

test('liên kết đặt lại mật khẩu thiếu token gợi ý gửi lại', async ({ page }) => {
  await page.goto('/dat-lai-mat-khau')
  await expect(page.getByRole('link', { name: 'Gửi lại liên kết' })).toBeVisible()
})
