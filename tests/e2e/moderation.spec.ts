import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'
import { asRole } from './roles'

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
})
