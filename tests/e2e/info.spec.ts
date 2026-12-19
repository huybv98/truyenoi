import { expect, test } from '@playwright/test'

test.describe('khách', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('trang thông tin mở được khi chưa đăng nhập, trang pháp lý ghi bản nháp', async ({ page }) => {
    await page.goto('/thong-tin/dieu-khoan')
    await expect(page).toHaveURL(/\/thong-tin\/dieu-khoan$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Điều khoản sử dụng' })).toBeVisible()
    await expect(page.getByText('Bản nháp, chủ dự án cần rà lại trước khi ra mắt')).toBeVisible()
    await page.getByRole('navigation', { name: 'Trang thông tin' }).getByRole('link', { name: 'Câu hỏi thường gặp' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Câu hỏi thường gặp' })).toBeVisible()
    await expect(page.getByText('Bản nháp, chủ dự án cần rà lại trước khi ra mắt')).toHaveCount(0)
  })

  test('trang khác vẫn đưa khách sang đăng nhập', async ({ page }) => {
    await page.goto('/kham-pha')
    await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fkham-pha$/)
  })
})

test('web: link ở footer mở trang thông tin', async ({ page }, info) => {
  test.skip(info.project.name !== 'web')
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Bản quyền và khiếu nại' }).click()
  await expect(page).toHaveURL(/\/thong-tin\/ban-quyen$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Bản quyền và khiếu nại' })).toBeVisible()
})

test('app: màn Tôi có trợ giúp và chính sách', async ({ page }, info) => {
  test.skip(info.project.name !== 'app')
  await page.goto('/toi')
  await page.getByRole('link', { name: 'Trợ giúp và chính sách' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hướng dẫn sử dụng' })).toBeVisible()
})
