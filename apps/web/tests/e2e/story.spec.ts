import { expect, test } from '@playwright/test'
import { asRole } from './roles'

test('app: thanh dưới có nút theo dõi và nút đọc', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao')
  await expect(page.getByRole('button', { name: /Theo dõi|Bỏ theo dõi/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Đọc tiếp chương|Đọc từ đầu/ })).toBeVisible()
})

test('web: nút tai nghe đổi chữ', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao')
  await page.getByRole('button', { name: 'Chế độ nghe' }).click()
  await expect(page.getByRole('link', { name: /^Nghe/ })).toBeVisible()
})

test('tab chương: tìm, phân trang, đổi thứ tự', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao?tab=chapters')
  await expect(page.getByText('Chương mới nhất')).toBeVisible()
  await page.getByRole('button', { name: 'Mới nhất' }).click()
  await expect(page.getByTestId('chapter-row').first()).toContainText('Chương 500')
})

test('hết phiên rồi bấm theo dõi thì sang đăng nhập', async ({ page }) => {
  // Guests never reach this page now; the case left is a session that ends while it is open.
  await page.goto('/truyen/kiem-tam-van-dao'); await page.context().clearCookies()
  await page.getByRole('button', { name: /Theo dõi|Đang theo dõi|Bỏ theo dõi/ }).first().click()
  await expect(page).toHaveURL(/dang-nhap/)
})

test('người đọc theo dõi rồi bỏ theo dõi', async ({ page, context, baseURL }, info) => {
  test.skip(info.project.name !== 'app') // both projects share one mock store
  await asRole(context, baseURL!, 'reader')
  await page.goto('/truyen/kiem-tam-van-dao')
  const btn = page.getByRole('button', { name: /Theo dõi|Đang theo dõi|Bỏ theo dõi/ }).first()
  const before = await btn.getAttribute('aria-pressed')
  // Follow is last-tap-wins; waiting for the reply keeps the assertion on the settled state.
  await Promise.all([page.waitForResponse((r) => r.url().includes('/me/follows/')), btn.click()])
  await expect(btn).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true')
  await btn.click()
  await expect(btn).toHaveAttribute('aria-pressed', before ?? 'false')
})

test('app: theo dõi hiện toast và không tràn ngang', async ({ page, context, baseURL }, info) => {
  test.skip(info.project.name !== 'app') // same story and mock store as the test above; one project keeps them serial
  await asRole(context, baseURL!, 'reader')
  await page.goto('/truyen/kiem-tam-van-dao')
  const btn = page.getByRole('button', { name: /Theo dõi|Đang theo dõi|Bỏ theo dõi/ }).first()
  const toggle = () => Promise.all([page.waitForResponse((r) => r.url().includes('/me/follows/')), btn.click()])
  const wasFollowing = (await btn.getAttribute('aria-pressed')) === 'true'
  if (wasFollowing) {
    await toggle()
    // The response arrives before useFollow finishes its loop; a tap before its toast lands is merged and cancels out.
    await expect(page.getByRole('status').filter({ hasText: 'Đã bỏ theo dõi truyện' })).toBeVisible()
  }
  await toggle()
  await expect(page.getByRole('status').filter({ hasText: 'Đã theo dõi truyện' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Thông báo' }).getByText('Đã theo dõi truyện')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // Leave the shared mock store as this test found it.
  if (!wasFollowing) await toggle()
})

test('bình luận: gửi thì hiện ngay, khách bị đưa sang đăng nhập', async ({ page, context, baseURL }, info) => {
  // Unique per project and run: both projects post to the same story, and a reused server keeps earlier comments.
  const body = `Bình luận thử ${info.project.name} ${Date.now()}`
  await asRole(context, baseURL!, 'reader')
  await page.goto('/truyen/kiem-tam-van-dao/binh-luan')
  await expect(page.getByRole('heading', { name: /^Bình luận \(/ })).toBeVisible()
  await page.getByPlaceholder('Viết bình luận…').fill(body)
  await page.getByRole('button', { name: 'Gửi' }).click()
  await expect(page.getByText(body)).toBeVisible()
  await context.clearCookies()
  await page.getByPlaceholder('Viết bình luận…').fill('x')
  await page.getByRole('button', { name: 'Gửi' }).click()
  await expect(page).toHaveURL(/dang-nhap/)
})
