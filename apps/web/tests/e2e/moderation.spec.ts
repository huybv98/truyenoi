import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'
import { asRole, BACKEND } from './roles'

// A story made here has no chapters, so even once approved it is in no list (explore.spec counts 72); afterEach deletes it,
// so the admin duplicates list and counts stay as seeded. Titles carry the project and the clock: both projects share mock state.
const storyBody = (title: string) => ({ title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'Truyện thử duyệt.', coverKey: null })

async function createAsAuthor(page: Page, context: BrowserContext, baseURL: string, name: string): Promise<{ id: string; slug: string; title: string }> {
  await asRole(context, baseURL, 'author')
  const title = `Chờ Duyệt ${name} ${Date.now()}`
  const res = await page.request.post('/api/v1/author/stories', { data: storyBody(title) })
  expect(res.status()).toBe(201)
  const { id, slug } = await res.json()
  return { id, slug, title }
}

test.describe('duyệt truyện', () => {
  let created: string | null = null
  let guest: APIRequestContext | null = null
  test.beforeEach(async ({ playwright, baseURL }) => {
    // No cookies: the public API as a stranger sees it (mock mode's reader is the story's owner, u1).
    guest = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  })
  test.afterEach(async ({ page, context, baseURL }) => {
    await guest?.dispose()
    if (!created) return
    await asRole(context, baseURL!, 'admin')
    expect((await page.request.delete(`/api/v1/admin/stories/${created}`)).status(), 'cleanup DELETE must succeed').toBe(204)
    created = null
  })

  test('truyện mới chờ duyệt: người lạ không thấy, admin duyệt ở trang quản trị thì hiện', async ({ page, context, baseURL }, info) => {
    const s = await createAsAuthor(page, context, baseURL!, info.project.name)
    created = s.id
    expect((await guest!.get(`/api/v1/stories/${s.slug}`)).status()).toBe(404)
    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    await expect(page.getByRole('heading', { name: 'Truyện chờ duyệt' })).toBeVisible()
    const row = page.getByTestId('moderation-row').filter({ hasText: s.title })
    await expect(row.getByRole('link', { name: s.title })).toHaveAttribute('href', `/truyen/${s.slug}`)
    await row.getByRole('button', { name: 'Duyệt' }).click()
    await expect(row).toHaveCount(0)
    expect((await guest!.get(`/api/v1/stories/${s.slug}`)).status()).toBe(200)
  })

  test('từ chối cần lý do; tác giả thấy lý do, sửa truyện thì quay về chờ duyệt', async ({ page, context, baseURL }, info) => {
    const s = await createAsAuthor(page, context, baseURL!, `${info.project.name} tc`)
    created = s.id
    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('moderation-row').filter({ hasText: s.title })
    await row.getByRole('button', { name: 'Từ chối' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Từ chối' }).click()
    await expect(dialog.getByRole('alert')).toHaveText('Nhập lý do từ chối')
    await dialog.getByLabel('Lý do từ chối').fill('Trùng truyện khác')
    await dialog.getByRole('button', { name: 'Từ chối' }).click()
    await expect(row).toHaveCount(0)
    expect((await guest!.get(`/api/v1/stories/${s.slug}`)).status()).toBe(404)

    await asRole(context, baseURL!, 'author')
    await page.goto('/tac-gia')
    const card = page.getByTestId('author-story').filter({ hasText: s.title })
    await expect(card).toContainText('Bị từ chối: Trùng truyện khác')
    expect((await page.request.patch(`/api/v1/author/stories/${s.id}`, { data: { description: 'Đã viết lại.' } })).ok()).toBe(true)
    await page.reload()
    await expect(card).toContainText('Chờ duyệt')
    await expect(card).not.toContainText('Bị từ chối')
  })
})

test.describe('đăng ký làm tác giả', () => {
  const PEN = 'E2E Bút Danh'
  let readerId = ''
  // Leaves no pending E2E application behind, even after a failure midway.
  test.afterEach(async ({ page, context, baseURL }, info) => {
    if (info.project.name !== 'web-duyet') return
    await asRole(context, baseURL!, 'admin')
    const res = await page.request.get('/api/v1/admin/author-applications?status=pending&pageSize=50')
    for (const a of (await res.json()).items.filter((x: { penName: string }) => x.penName === PEN)) {
      expect((await page.request.post(`/api/v1/admin/author-applications/${a.id}/approve`)).status()).toBe(204)
    }
    // Backend: approval really made the seeded reader an author, and every other spec expects a reader. Mock mode's reader is
    // u1, already stored as an author, and is also the mock admin, who may not change their own role.
    if (BACKEND && readerId) expect((await page.request.patch(`/api/v1/admin/users/${readerId}`, { data: { role: 'reader' } })).ok(), 'cleanup PATCH must succeed').toBe(true)
  })

  test('web: gửi đơn ở màn Tôi, admin duyệt, người gửi nhận thông báo', async ({ page, context, baseURL }, info) => {
    // One reader account for both projects, and it may hold only one pending application.
    test.skip(info.project.name !== 'web-duyet', 'một tài khoản độc giả dùng chung')
    readerId = (await (await page.request.get('/api/v1/me')).json()).id
    await page.goto('/toi')
    await page.getByRole('navigation', { name: 'Tài khoản' }).getByRole('link', { name: 'Đăng ký làm tác giả' }).click()
    await expect(page).toHaveURL('/toi/dang-ky-tac-gia')
    await page.getByLabel('Bút danh').fill(PEN)
    await page.getByLabel('Giới thiệu ngắn').fill('Tôi viết truyện ngắn đã ba năm.')
    await page.getByLabel('Link tác phẩm mẫu (không bắt buộc)').fill('https://example.com/e2e')
    await page.getByRole('button', { name: 'Gửi đơn' }).click()
    const waiting = page.getByRole('heading', { name: 'Đang chờ duyệt' })
    await expect(waiting).toBeVisible()
    await page.reload()
    await expect(waiting).toBeVisible()

    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('moderation-row').filter({ hasText: PEN })
    await expect(row.getByRole('link', { name: 'Mở link' })).toHaveAttribute('href', 'https://example.com/e2e')
    await row.getByRole('button', { name: 'Duyệt' }).click()
    await expect(row).toHaveCount(0)

    await asRole(context, baseURL!, 'reader')
    await page.goto('/thong-bao')
    await expect(page.getByRole('link', { name: /Đơn đăng ký tác giả của bạn đã được duyệt/ }).first()).toBeVisible()
  })
})
