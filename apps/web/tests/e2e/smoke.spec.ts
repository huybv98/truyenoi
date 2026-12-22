import { expect, test } from '@playwright/test'

test('trang chủ trả 200', async ({ page }) => {
  const r = await page.goto('/')
  expect(r?.status()).toBe(200)
})

// Screen readers jump by heading: every screen names itself with exactly one level-1 heading (visible or sr-only).
for (const path of ['/', '/kham-pha', '/tu-truyen', '/thong-bao', '/toi', '/truyen/kiem-tam-van-dao/binh-luan', '/truyen/kiem-tam-van-dao/chuong/2', '/truyen/hai-tac-bien-suong/chuong/1', '/khong-co-trang']) {
  test(`${path} có đúng một h1`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1').filter({ visible: true })).toHaveCount(1)
  })
}

// One main landmark per screen, including 404 pages rendered inside the site and reader layouts.
for (const path of ['/', '/kham-pha', '/tu-truyen', '/thong-bao', '/toi', '/truyen/kiem-tam-van-dao', '/truyen/khong-co', '/truyen/kiem-tam-van-dao/chuong/2', '/truyen/kiem-tam-van-dao/nghe/305', '/truyen/kiem-tam-van-dao/chuong/99999']) {
  test(`${path} có đúng một vùng main`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('main')).toHaveCount(1)
  })
}
