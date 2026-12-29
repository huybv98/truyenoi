import { expect, test } from '@playwright/test'
import { asRole } from './roles'

test('reader vào quản trị bị đưa về trang chủ', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'reader')
  await page.goto('/quan-tri'); await expect(page).toHaveURL('/')
})
test.describe('quản trị', () => {
  test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'admin') })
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
  test('web: chữ cột hạn mức thẳng hàng với tiêu đề cột', async ({ page }, info) => {
    test.skip(info.project.name !== 'web')
    await page.goto('/quan-tri')
    // The text itself, not the box: a ghost button's own padding must not push the value off the header's edge.
    const textLeft = (el: Element) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().left) }
    const head = await page.getByRole('columnheader', { name: /Hạn mức/ }).evaluate(textLeft)
    const cell = await page.getByTestId('admin-user').first().getByRole('button', { name: /Sửa hạn mức/ }).evaluate(textLeft)
    expect(Math.abs(cell - head)).toBeLessThanOrEqual(1)
  })
  test('không có chân trang ở khu quản trị', async ({ page }) => { await page.goto('/quan-tri'); await expect(page.locator('footer')).toHaveCount(0) })
  // Mock state is shared by both projects running in parallel, so each project edits its own seeded reader that no other spec touches.
  // Tests in this file run serially per project (fullyParallel is off), so they may share it.
  const READER = { app: { id: 'u-mai-chi', name: 'Mai Chi' }, web: { id: 'u-duc-huy', name: 'Đức Huy' } } as const
  const me = (project: string) => {
    if (project !== 'app' && project !== 'web') throw new Error(`Unknown Playwright project: ${project}`)
    return READER[project]
  }
  async function pickReader(page: import('@playwright/test').Page, project: string) {
    await page.goto('/quan-tri')
    return page.getByTestId('admin-user').filter({ has: page.getByRole('cell', { name: me(project).name, exact: true }) })
  }
  // Restores through the API even when a test failed midway; harmless when nothing changed.
  test.afterEach(async ({ page }, info) => {
    const res = await page.request.patch(`/api/v1/admin/users/${me(info.project.name).id}`, { data: { role: 'reader', imageQuotaBytes: null, audioQuotaBytes: null } })
    expect(res.ok(), 'cleanup PATCH must succeed').toBe(true)
    expect((await page.request.delete(`/api/v1/admin/users/${me(info.project.name).id}/ban`)).ok(), 'cleanup unban must succeed').toBe(true)
  })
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
  test('khóa tài khoản sau khi xác nhận, rồi mở khóa', async ({ page }, info) => {
    await page.goto('/quan-tri')
    const row = page.getByTestId('admin-user').filter({ hasText: me(info.project.name).name })
    await row.getByRole('button', { name: /^Khóa tài khoản/ }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('không đăng nhập lại được')
    await dialog.getByRole('button', { name: 'Khóa tài khoản' }).click()
    await expect(row).toContainText('Đã khóa từ')
    await page.reload()
    await expect(row).toContainText('Đã khóa từ')
    await row.getByRole('button', { name: /^Mở khóa/ }).click()
    await expect(row).not.toContainText('Đã khóa từ')
    await expect(row.getByRole('button', { name: /^Khóa tài khoản/ })).toBeVisible()
  })
  test('hạn mức không hợp lệ báo lỗi, không gửi', async ({ page }, info) => {
    const row = await pickReader(page, info.project.name)
    await row.getByRole('button', { name: /Sửa hạn mức/ }).click()
    await page.getByLabel('Audio (GB)').fill('1e3'); await page.getByRole('button', { name: 'Lưu' }).click()
    // Next also renders its route announcer with role=alert (brief item 8); this locator skips it so it matches only the form error.
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText('Nhập số GB')
  })
})
