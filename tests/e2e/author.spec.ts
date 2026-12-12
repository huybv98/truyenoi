import { expect, test } from '@playwright/test'

test.describe('khu tác giả', () => {
  test.beforeEach(async ({ context, baseURL }) => { await context.addCookies([{ name: 'mock_role', value: 'author', url: baseURL! }]) })
  test('đăng chương: soạn, xem trước, nút đăng', async ({ page }) => {
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi'); await page.getByLabel('Tên chương').fill('Gió nổi')
    await page.getByRole('button', { name: 'Xem trước' }).first().click(); await expect(page.getByText('Chương chưa được đăng')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible()
  })
  test('thể loại tối đa 4', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi'); const chips = page.getByTestId('genre-chip')
    for (let i = 0; i < 5; i++) await chips.nth(i).click()
    await expect(page.locator('[data-testid=genre-chip][aria-pressed=true]')).toHaveCount(4)
  })
  test('ảnh bìa PNG được nén WebP trước khi tải lên', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi')
    const b64 = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 1600
      const g = c.getContext('2d')!; g.fillStyle = '#c33'; g.fillRect(0, 0, 600, 800)
      return c.toDataURL('image/png').split(',')[1]
    })
    const put = page.waitForRequest((r) => r.url().includes('/api/v1/mock-upload/') && r.method() === 'PUT')
    await page.getByLabel('Chọn ảnh bìa').setInputFiles({ name: 'bia.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') })
    expect((await put).headers()['content-type']).toBe('image/webp')
    // Playwright exposes no body for Blob uploads; the preview shows the same compressed blob that was uploaded.
    const src = await page.locator('img[src^="blob:"]').getAttribute('src')
    const magic = await page.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u!)).arrayBuffer()); return String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12)) }, src)
    expect(magic).toBe('RIFFWEBP')
  })
  test('khung dung lượng có Ảnh và Audio', async ({ page }) => { await page.goto('/tac-gia'); await expect(page.getByText('Ảnh')).toBeVisible(); await expect(page.getByText('Audio')).toBeVisible() })
})

test.describe('khu tác giả: luồng đăng và sửa chương', () => {
  test.beforeEach(async ({ context, baseURL }) => { await context.addCookies([{ name: 'mock_role', value: 'author', url: baseURL! }]) })
  // Mock state is shared by both projects and survives reruns against a reused server (the API has no chapter delete),
  // so numbers derive from the clock: the *4 spacing keeps project and test slots apart, a new second gives new numbers.
  // Read the clock per call (not at module load) so a same-worker retry gets a fresh number; the API has no upper bound on n.
  const num = (name: string, slot: 0 | 2) => 10_000 + Math.floor(Date.now() / 1000) * 4 + slot + (name === 'app' ? 0 : 1)

  test('đăng chương mới: tạo rồi gọi đăng, quay về trang quản lý', async ({ page }, info) => {
    // Really publishing would change kiem-tam-van-dao (story.spec expects chapter 500 newest) and creating a story would
    // change the explore count (explore.spec expects exactly 72), so only the publish call is stubbed; the chapter is created for real.
    const n = num(info.project.name, 0)
    await page.route('**/api/v1/author/chapters/*/publish', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'x', n, title: 'Gió nổi', status: 'published', updatedAt: new Date().toISOString(), publishedAt: new Date().toISOString(), audio: null }) }))
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    await page.getByLabel('Số chương').fill(String(n)); await page.getByLabel('Tên chương').fill('Gió nổi')
    await page.getByLabel('Nội dung').fill('Đoạn một.\n\nĐoạn hai.')
    const publish = page.waitForRequest((r) => r.url().includes('/publish') && r.method() === 'POST')
    await page.getByRole('button', { name: 'Đăng chương' }).click()
    await publish
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id$/)
    await expect(page.getByTestId('author-chapter').filter({ hasText: `Chương ${n}: Gió nổi` })).toBeVisible()
  })

  test('sửa chương nháp: form có sẵn dữ liệu, nút là Đăng chương', async ({ page }, info) => {
    const n = num(info.project.name, 2)
    const res = await page.request.post('/api/v1/author/stories/kiem-tam-id/chapters', { data: { n, title: 'Bản nháp', paragraphs: ['Nội dung nháp'] } })
    expect(res.status()).toBe(201)
    const { id } = await res.json()
    await page.goto(`/tac-gia/chuong/${id}/sua`)
    await expect(page.getByLabel('Tên chương')).toHaveValue('Bản nháp')
    await expect(page.getByLabel('Nội dung')).toHaveValue('Nội dung nháp')
    await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible()
  })
})
