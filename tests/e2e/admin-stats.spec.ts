import { expect, test } from '@playwright/test'
import { asRole } from './roles'

test('admin mở thống kê từ ô số liệu: 30 ngày và 10 truyện đọc nhiều', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'admin')
  await page.goto('/quan-tri')
  await page.getByRole('link', { name: /Người dùng/ }).first().click()
  await expect(page).toHaveURL(/\/quan-tri\/thong-ke$/)
  await expect(page.getByRole('heading', { name: 'Thống kê', level: 1 })).toBeVisible()
  await expect(page.getByTestId('stats-row')).toHaveCount(30)
  await expect(page.getByRole('columnheader', { name: 'Lượt đọc' })).toBeVisible()
  await expect(page.getByTestId('stats-top').getByRole('listitem')).toHaveCount(10)
  await expect(page.getByRole('navigation', { name: 'Khu quản trị' }).getByRole('link', { name: 'Thống kê' })).toHaveAttribute('aria-current', 'page')
})

test('người không phải admin không vào được thống kê', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'author')
  await page.goto('/quan-tri/thong-ke')
  await expect(page).not.toHaveURL(/\/quan-tri\/thong-ke/)
  await expect(page.getByRole('heading', { name: 'Thống kê', level: 1 })).toHaveCount(0)
})
