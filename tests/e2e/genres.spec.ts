import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// Genres show in the header menu and filters of every page, so this runs in web-duyet only, after the other specs,
// and always leaves the seeded list as it found it.
const SLUG = 'e2e-the-loai'
let original: string[] = []

test.beforeEach(async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'admin')
  original = (await (await page.request.get('/api/v1/genres')).json()).map((g: { slug: string }) => g.slug).filter((s: string) => s !== SLUG)
})
test.afterEach(async ({ page, context, baseURL }) => {
  // A test may have switched to another role.
  await asRole(context, baseURL!, 'admin')
  const now: string[] = (await (await page.request.get('/api/v1/genres')).json()).map((g: { slug: string }) => g.slug)
  if (now.includes(SLUG)) expect((await page.request.delete(`/api/v1/admin/genres/${SLUG}`)).status(), 'cleanup DELETE').toBe(204)
  expect((await page.request.put('/api/v1/admin/genres', { data: { slugs: original } })).status(), 'cleanup PUT').toBe(204)
})

test('thêm, đổi tên, đổi thứ tự rồi xóa thể loại', async ({ page }) => {
  await page.goto('/quan-tri/the-loai')
  await expect(page.getByRole('heading', { name: 'Thể loại', level: 1 })).toBeVisible()
  await page.getByLabel('Tên thể loại mới').fill('E2E Thể Loại')
  await page.getByRole('button', { name: 'Thêm' }).click()
  const rows = page.getByTestId('genre-row')
  await expect(rows.last()).toContainText('E2E Thể Loại')
  await expect(rows.last()).toContainText(SLUG)

  await page.getByRole('button', { name: 'Đổi tên E2E Thể Loại' }).click()
  await page.getByRole('dialog').getByLabel('Tên mới').fill('E2E Đã Đổi')
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rows.last()).toContainText('E2E Đã Đổi')
  await expect(rows.last()).toContainText(SLUG)

  await page.getByRole('button', { name: 'Đưa E2E Đã Đổi lên' }).click()
  await expect(rows.nth(-2)).toContainText('E2E Đã Đổi')
  await page.reload()
  await expect(rows.nth(-2)).toContainText('E2E Đã Đổi')

  await page.getByRole('button', { name: 'Xóa E2E Đã Đổi' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('E2E Đã Đổi')).toHaveCount(0)
})

test('không xóa được thể loại đang có truyện', async ({ page }) => {
  await page.goto('/quan-tri/the-loai')
  await page.getByRole('button', { name: 'Xóa Tiên hiệp' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(/Thể loại đang có \d+ truyện/)
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()
  await expect(page.getByTestId('genre-row').first()).toContainText('Tiên hiệp')
})

test('độc giả không vào được trang thể loại', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'reader')
  await page.goto('/quan-tri/the-loai')
  await expect(page).toHaveURL('/')
})
