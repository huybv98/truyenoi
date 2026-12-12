import { expect, test } from '@playwright/test'
import { asRole, BACKEND, signInSeed } from './roles'

// auth.spec.ts requires guests to be redirected from /tu-truyen, so these library tests sign in first.
test.describe('tủ truyện', () => {
  test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'reader') })
  test('app: tủ truyện 2 tab có số, dòng không có nút', async ({ page }, info) => {
    test.skip(info.project.name !== 'app', 'web dùng thanh lọc thay cho tab (test bên dưới)')
    await page.goto('/tu-truyen'); await expect(page.getByRole('tab', { name: /Đang đọc \(\d+\)/ })).toBeVisible()
    await expect(page.getByTestId('library-row').first().getByRole('button')).toHaveCount(0)
  })
  test('web: tủ truyện có thanh lọc ở trên, danh sách ở dưới, không có tab', async ({ page }, info) => {
    test.skip(info.project.name !== 'web', 'app giữ 2 tab')
    await page.goto('/tu-truyen')
    await expect(page.getByRole('heading', { level: 1, name: 'Tủ truyện' })).toBeVisible()
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Tất cả \(\d+\)$/ })).toHaveAttribute('aria-pressed', 'true')
    const rows = page.getByTestId('library-row').filter({ visible: true })
    const all = await rows.count()
    await page.getByRole('button', { name: /^Đang đọc \(\d+\)$/ }).click()
    await expect(rows).not.toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Tìm trong tủ truyện' }).fill('khong co truyen nay')
    await expect(page.getByText('Không có truyện nào khớp bộ lọc.')).toBeVisible()
    await page.getByRole('button', { name: 'Bỏ lọc' }).click()
    await page.getByRole('button', { name: /^Tất cả/ }).click()
    await expect(rows).toHaveCount(all)
  })
  test('tủ truyện của người đăng nhập có dòng, bấm cả dòng mở truyện', async ({ page }) => {
    await page.goto('/tu-truyen')
    // App and web layouts are both in the page (split by CSS); only the visible one counts.
    const row = page.getByTestId('library-row').filter({ visible: true }).first()
    await expect(row).toBeVisible()
    await expect(row.getByRole('button')).toHaveCount(0)
    await row.click(); await expect(page).toHaveURL(/\/truyen\//)
  })
})
test('đổi màu nhấn ở Tôi', async ({ page }) => {
  await page.goto('/toi'); await page.getByRole('button', { name: 'Xanh ngọc' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'emerald')
})
test('404 tiếng Việt', async ({ page }) => {
  const r = await page.goto('/truyen/khong-co-truyen-nay'); expect(r?.status()).toBe(404)
  await expect(page.getByText('Không tìm thấy trang')).toBeVisible()
})

test.describe('Tôi: đăng xuất và đổi vai trò', () => {
  // Contexts are per test, but the original cookie is restored anyway so a later change to shared state cannot leak.
  const role = (value: string, url: string) => ({ name: 'mock_role', value, url })

  test('đăng xuất xóa cookie vai trò rồi về trang chủ', async ({ page, context, baseURL }) => {
    test.skip(BACKEND, 'cookie mock_role chỉ có ở chế độ dữ liệu giả; bản backend ở test dưới')
    await context.addCookies([role('reader', baseURL!)])
    try {
      await page.goto('/toi')
      await page.getByRole('button', { name: 'Đăng xuất' }).click()
      await expect(page).toHaveURL('/')
      expect((await context.cookies()).find((c) => c.name === 'mock_role')).toBeUndefined()
    } finally { await context.addCookies([role('reader', baseURL!)]) }
  })

  test('đổi vai trò đặt lại cookie và mở khu tác giả', async ({ page, context, baseURL }) => {
    test.skip(BACKEND, 'khối đổi vai trò bị ẩn khi MOCK=0')
    await context.addCookies([role('reader', baseURL!)])
    try {
      await page.goto('/toi')
      await expect(page.getByRole('link', { name: 'Khu tác giả' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Tác giả', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Tác giả', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('link', { name: 'Khu tác giả' })).toBeVisible()
      expect((await context.cookies()).find((c) => c.name === 'mock_role')?.value).toBe('author')
    } finally { await context.addCookies([role('reader', baseURL!)]) }
  })
  test('backend: đăng xuất về trang chủ, sau đó là khách', async ({ page, baseURL }, info) => {
    test.skip(!BACKEND, 'đăng xuất bằng Better Auth chỉ có khi MOCK=0')
    test.skip(info.project.name !== 'app', 'Better Auth cho 3 lần đăng nhập mỗi 10 giây; một project là đủ')
    // A session of its own: signing out deletes it in the DB, which would log out every test sharing the saved reader session.
    await signInSeed(page.request, baseURL!, 'nguoikhac@example.com')
    await page.goto('/toi')
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL('/')
    await page.goto('/toi')
    await expect(page.getByRole('main').getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  })
})
