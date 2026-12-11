import { expect, test } from '@playwright/test'

test('reader vào quản trị bị đưa về trang chủ', async ({ page, context }) => {
  await context.addCookies([{ name: 'mock_role', value: 'reader', url: 'http://localhost:3100' }])
  await page.goto('/quan-tri'); await expect(page).toHaveURL('/')
})
test.describe('quản trị', () => {
  test.beforeEach(async ({ context }) => { await context.addCookies([{ name: 'mock_role', value: 'admin', url: 'http://localhost:3100' }]) })
  test('admin thấy 3 thanh dung lượng', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByText(/Cloudflare R2/)).toBeVisible(); await expect(page.getByText(/Database \(Neon\)/)).toBeVisible()
    await expect(page.getByText(/Worker/)).toBeVisible()
    await expect(page.getByRole('progressbar')).toHaveCount(3)
  })
  test('bảng người dùng có nút cấp quyền tác giả', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByRole('heading', { name: 'Người dùng' })).toBeVisible()
    await expect(page.getByRole('button', { name: /(Cấp|Thu) quyền tác giả/ }).first()).toBeVisible()
  })
  test('gộp truyện trùng hỏi xác nhận, hủy thì không đổi', async ({ page }) => {
    await page.goto('/quan-tri')
    await expect(page.getByRole('heading', { name: 'Truyện có thể bị trùng' })).toBeVisible()
    await page.getByRole('button', { name: 'Gộp' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Hủy' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Gộp' }).first()).toBeVisible()
  })
  test('không có chân trang ở khu quản trị', async ({ page }) => { await page.goto('/quan-tri'); await expect(page.locator('footer')).toHaveCount(0) })
  // Mock state is shared by both projects running in parallel, so each project edits its own reader.
  async function pickReader(page: import('@playwright/test').Page, project: string) {
    await page.goto('/quan-tri')
    const row = page.getByTestId('admin-user').filter({ has: page.getByRole('button', { name: 'Cấp quyền tác giả' }) }).nth(project === 'app' ? 0 : 1)
    const name = (await row.locator('td').first().innerText()).trim()
    return page.getByTestId('admin-user').filter({ has: page.getByRole('cell', { name, exact: true }) })
  }
  test('cấp rồi thu quyền tác giả', async ({ page }, info) => {
    const row = await pickReader(page, info.project.name)
    await row.getByRole('button', { name: 'Cấp quyền tác giả' }).click()
    await expect(row.getByRole('button', { name: 'Thu quyền tác giả' })).toBeVisible()
    await expect(row.getByRole('cell', { name: 'Tác giả', exact: true })).toBeVisible()
    await row.getByRole('button', { name: 'Thu quyền tác giả' }).click()
    await expect(row.getByRole('button', { name: 'Cấp quyền tác giả' })).toBeVisible()
    await expect(row.getByRole('cell', { name: 'Độc giả', exact: true })).toBeVisible()
  })
  test('sửa hạn mức theo GB rồi trả về mặc định', async ({ page }, info) => {
    const row = await pickReader(page, info.project.name)
    await row.getByRole('button', { name: /Sửa hạn mức/ }).click()
    await page.getByLabel('Ảnh (GB)').fill('3,5'); await page.getByRole('button', { name: 'Lưu' }).click()
    await expect(row.getByRole('button', { name: /Sửa hạn mức/ })).toContainText('Ảnh 3,5 GB · Audio mặc định')
    await row.getByRole('button', { name: /Sửa hạn mức/ }).click()
    await page.getByLabel('Ảnh (GB)').fill(''); await page.getByRole('button', { name: 'Lưu' }).click()
    await expect(row.getByRole('button', { name: /Sửa hạn mức/ })).toContainText('Ảnh mặc định · Audio mặc định')
  })
  test('hạn mức không hợp lệ báo lỗi, không gửi', async ({ page }, info) => {
    const row = await pickReader(page, info.project.name)
    await row.getByRole('button', { name: /Sửa hạn mức/ }).click()
    await page.getByLabel('Audio (GB)').fill('1e3'); await page.getByRole('button', { name: 'Lưu' }).click()
    await expect(page.getByRole('alert')).toContainText('Nhập số GB')
  })
})
