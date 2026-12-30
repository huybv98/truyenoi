import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// Other specs create stories and read chapters as the same account, so no number and no row count of the story table is checked here.
test('tác giả mở thống kê, rồi thống kê của một truyện', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'author')
  await page.goto('/tac-gia')
  await page.getByRole('link', { name: 'Thống kê' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/thong-ke$/)
  await expect(page.getByRole('heading', { name: 'Thống kê', level: 1 })).toBeVisible()
  await expect(page.getByTestId('stats-row')).toHaveCount(30)
  await expect(page.getByRole('columnheader', { name: 'Theo dõi mới' })).toBeVisible()
  await page.getByRole('link', { name: 'Kiếm Tâm Vấn Đạo' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id\/thong-ke$/)
  await expect(page.getByTestId('stats-row')).toHaveCount(30)
  await expect(page.getByRole('heading', { name: 'Dừng đọc giữa chừng' })).toBeVisible()
  await expect(page.getByText(/người đã đọc/)).toBeVisible()
})

test('từ trang quản lý truyện mở được thống kê', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'author')
  await page.goto('/tac-gia/truyen/kiem-tam-id')
  await page.getByRole('link', { name: 'Thống kê' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id\/thong-ke$/)
  await page.getByRole('navigation', { name: 'Đường dẫn' }).getByRole('link', { name: 'Kiếm Tâm Vấn Đạo' }).click()
  await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id$/)
})

test('chỉ bảng cuộn ngang, trang thì không', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'author')
  for (const path of ['/tac-gia/thong-ke', '/tac-gia/truyen/kiem-tam-id/thong-ke']) {
    await page.goto(path)
    await expect(page.getByTestId('stats-row').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0)
  }
})

test('người đọc không vào được thống kê tác giả', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'reader')
  for (const path of ['/tac-gia/thong-ke', '/tac-gia/truyen/kiem-tam-id/thong-ke']) {
    await page.goto(path)
    await expect(page).not.toHaveURL(/thong-ke/)
  }
})
