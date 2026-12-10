import { expect, test } from '@playwright/test'

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'mock_role', value: 'reader', domain: 'localhost', path: '/' }])
})

test('app: đủ phần theo thứ tự', async ({ page }) => {
  await page.goto('/')
  const heads = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(heads).toEqual(['Đang đọc', 'BTV đề cử', 'Mới cập nhật', 'Bình luận mới', 'Tiểu thuyết mới', 'Truyện tranh mới', 'Truyện audio mới'])
})

test('khách không có phần Đang đọc', async ({ page, context }) => {
  await context.clearCookies()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2, name: 'BTV đề cử' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Đang đọc' })).toHaveCount(0)
})

test('app có 4 ô lối tắt, web không có', async ({ page }, info) => {
  await page.goto('/')
  const qk = page.getByRole('link', { name: 'Xếp hạng' })
  if (info.project.name === 'app') await expect(qk).toBeVisible()
  else await expect(qk).toBeHidden()
})

test('truyện ở Truyện audio mới mở chế độ nghe', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('sec-newAudio').getByRole('link').first().click()
  await expect(page).toHaveURL(/mode=listen/)
})
