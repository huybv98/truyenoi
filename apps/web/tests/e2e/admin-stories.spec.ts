import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// Runs in app-duyet/web-duyet: restoring notifies the shared author account (see playwright.config.ts).
// Each test makes its own chapterless story (in no public list), titled with the project and the clock, and deletes it.
const CLAIM = { name: 'E2E Chủ Quyền', email: 'chuquyen@example.com', description: 'Tôi là tác giả gốc của truyện này.', confirm: true }

test.describe('quản lý truyện', () => {
  let created: { id: string; slug: string; title: string } | null = null
  test.beforeEach(async ({ page, context, baseURL }, info) => {
    await asRole(context, baseURL!, 'author')
    const title = `Quản Lý ${info.project.name} ${Date.now()}`
    const res = await page.request.post('/api/v1/author/stories', { data: { title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'Truyện thử quản lý.', coverKey: null } })
    expect(res.status()).toBe(201)
    const { id, slug } = await res.json()
    created = { id, slug, title }
    await asRole(context, baseURL!, 'admin')
  })
  test.afterEach(async ({ page, context, baseURL }) => {
    await asRole(context, baseURL!, 'admin')
    if (created) expect([204, 404]).toContain((await page.request.delete(`/api/v1/admin/stories/${created.id}`)).status())
    created = null
  })

  test('tìm, bật BTV đề cử, lọc trạng thái', async ({ page }) => {
    const s = created!
    await page.goto(`/quan-tri/truyen?q=${encodeURIComponent(s.title)}`)
    const row = page.getByTestId('admin-story').filter({ hasText: s.title })
    await expect(row).toContainText('Chờ duyệt')
    await expect(row.getByRole('link', { name: s.title, exact: true })).toHaveAttribute('href', `/truyen/${s.slug}`)
    await row.getByRole('checkbox', { name: `BTV đề cử: ${s.title}` }).click()
    await expect(row.getByRole('checkbox', { name: `BTV đề cử: ${s.title}` })).toBeChecked()
    await page.reload()
    await expect(row.getByRole('checkbox', { name: `BTV đề cử: ${s.title}` })).toBeChecked()
    await page.getByLabel('Trạng thái').selectOption('duyet')
    await page.getByRole('button', { name: 'Lọc' }).click()
    await expect(page).toHaveURL(/duyet=duyet/)
    await expect(row).toHaveCount(0)
  })

  test('truyện bị gỡ do khiếu nại: khôi phục thì công khai lại', async ({ page }) => {
    const s = created!
    expect((await page.request.post(`/api/v1/admin/stories/${s.id}/approve`)).status()).toBe(204)
    expect((await page.request.post(`/api/v1/stories/${s.slug}/copyright-claims`, { data: CLAIM })).status()).toBe(201)
    const claims = (await (await page.request.get('/api/v1/admin/copyright-claims?pageSize=50')).json()).items
    const claim = claims.find((c: { story: { slug: string } }) => c.story.slug === s.slug)
    expect((await page.request.post(`/api/v1/admin/copyright-claims/${claim.id}/remove`)).status()).toBe(204)

    await page.goto(`/quan-tri/truyen?duyet=go&q=${encodeURIComponent(s.title)}`)
    const row = page.getByTestId('admin-story').filter({ hasText: s.title })
    await expect(row).toContainText('Bị gỡ (bản quyền)')
    await row.getByRole('button', { name: `Khôi phục ${s.title}` }).click()
    await expect(row).toHaveCount(0)
    await page.goto(`/quan-tri/truyen?q=${encodeURIComponent(s.title)}`)
    await expect(row).toContainText('Đã duyệt')
  })

  test('xóa cần gõ đúng tên truyện', async ({ page }) => {
    const s = created!
    await page.goto(`/quan-tri/truyen?q=${encodeURIComponent(s.title)}`)
    const row = page.getByTestId('admin-story').filter({ hasText: s.title })
    await row.getByRole('button', { name: `Xóa ${s.title}` }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: 'Xóa truyện' })).toBeDisabled()
    await dialog.getByLabel('Gõ đúng tên truyện để xác nhận').fill(s.title)
    await dialog.getByRole('button', { name: 'Xóa truyện' }).click()
    await expect(row).toHaveCount(0)
    expect((await page.request.delete(`/api/v1/admin/stories/${s.id}`)).status()).toBe(404)
    created = null
  })

  test('đặt rồi gỡ banner', async ({ page }) => {
    const s = created!
    await page.goto(`/quan-tri/truyen?q=${encodeURIComponent(s.title)}`)
    const row = page.getByTestId('admin-story').filter({ hasText: s.title })
    // A 900x450 PNG drawn in the page: the dialog cuts it to 3:1 and encodes WebP, as with a real photo.
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas')
      Object.assign(c, { width: 900, height: 450 })
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#3a7'; ctx.fillRect(0, 0, 900, 450)
      return c.toDataURL('image/png').split(',')[1]
    })
    await row.getByRole('button', { name: `Đặt banner của ${s.title}` }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Ảnh mới').setInputFiles({ name: 'banner.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
    await dialog.getByRole('button', { name: 'Tải lên' }).click()
    await expect(dialog).toHaveCount(0)
    await row.getByRole('button', { name: `Đổi banner của ${s.title}` }).click()
    await expect(dialog.getByRole('img', { name: `Banner hiện tại của ${s.title}` })).toBeVisible()
    await dialog.getByRole('button', { name: 'Gỡ banner' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(row.getByRole('button', { name: `Đặt banner của ${s.title}` })).toBeVisible()
  })
})
