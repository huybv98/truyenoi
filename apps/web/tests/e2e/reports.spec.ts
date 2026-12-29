import { expect, test, type APIRequestContext, type BrowserContext, type Page, type TestInfo } from '@playwright/test'
import { asRole } from './roles'

// Comments made here carry the project and the clock (both projects share mock state) and are hidden again at the end,
// so the story's comment count stays as seeded. Each project posts as its own account (backend: separate comment budgets).
const SLUG = 'kiem-tam-van-dao'
const poster = (info: TestInfo) => (info.project.name.startsWith('app') ? 'reader' : 'author')

async function postAndReport(req: APIRequestContext, body: string): Promise<string> {
  const res = await req.post(`/api/v1/stories/${SLUG}/comments`, { data: { body } })
  expect(res.status()).toBe(201)
  const { id } = await res.json()
  expect((await req.post(`/api/v1/comments/${id}/report`, { data: { reason: 'E2E báo cáo' } })).status()).toBe(204)
  return id
}
const listed = async (req: APIRequestContext, id: string) =>
  (await (await req.get(`/api/v1/stories/${SLUG}/comments`)).json()).items.some((c: { id: string }) => c.id === id)

test.describe('xử lý báo cáo', () => {
  let leftover: string | null = null
  // A comment the test left visible is reported again and hidden through the API.
  test.afterEach(async ({ page, context, baseURL }) => {
    if (!leftover) return
    await asRole(context, baseURL!, 'admin')
    expect((await page.request.post(`/api/v1/comments/${leftover}/report`, { data: { reason: 'E2E dọn' } })).status()).toBe(204)
    expect((await page.request.post(`/api/v1/admin/reports/comment/${leftover}/hide`, { data: {} })).status(), 'cleanup hide must succeed').toBe(204)
    leftover = null
  })

  test('admin ẩn bình luận bị báo cáo sau khi xác nhận: dòng biến mất, bình luận không còn', async ({ page, context, baseURL }, info) => {
    const body = `E2E ẩn ${info.project.name} ${Date.now()}`
    await asRole(context, baseURL!, poster(info))
    const id = await postAndReport(page.request, body)
    leftover = id
    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('report-row').filter({ hasText: body })
    await expect(row).toContainText('Lý do: E2E báo cáo')
    await expect(row.getByRole('link', { name: 'Kiếm Tâm Vấn Đạo' })).toHaveAttribute('href', `/truyen/${SLUG}/binh-luan`)
    await row.getByRole('button', { name: 'Ẩn' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('không khôi phục được')
    await expect(dialog.getByRole('checkbox', { name: 'Khóa bình luận của người viết 7 ngày' })).not.toBeChecked()
    await dialog.getByRole('button', { name: 'Ẩn' }).click()
    await expect(row).toHaveCount(0)
    leftover = null
    expect(await listed(page.request, id)).toBe(false)
  })

  test('bỏ qua: dòng biến mất, bình luận vẫn còn', async ({ page, context, baseURL }, info) => {
    const body = `E2E bỏ qua ${info.project.name} ${Date.now()}`
    await asRole(context, baseURL!, poster(info))
    const id = await postAndReport(page.request, body)
    leftover = id
    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('report-row').filter({ hasText: body })
    await row.getByRole('button', { name: 'Bỏ qua' }).click()
    await expect(row).toHaveCount(0)
    expect(await listed(page.request, id)).toBe(true)
  })
})

// Seeded stories and people of their own for each project: mock state is shared, every mock role is one account, and a story made
// here would be that account's own, which it may not report.
test.describe('báo cáo truyện và người dùng', () => {
  const target = (info: TestInfo) => (info.project.name.startsWith('app')
    ? { slug: 'co-gai-doc-sao', person: 'Lam Nhi' } : { slug: 'robot-va-meo', person: 'Hoàng Long' })

  test('độc giả báo cáo truyện; admin gỡ truyện rồi khôi phục', async ({ page, context, baseURL }, info) => {
    const { slug } = target(info)
    await page.goto(`/truyen/${slug}`)
    const { id } = await (await page.request.get(`/api/v1/stories/${slug}`)).json() as { id: string }
    const title = await page.getByRole('heading', { level: 1 }).innerText()
    await page.getByRole('button', { name: 'Báo cáo truyện' }).click()
    const form = page.getByRole('dialog', { name: 'Báo cáo truyện' })
    await form.getByLabel('Bạo lực, thù ghét').check()
    await form.getByLabel(/Ghi chú/).fill('E2E chương 2')
    await form.getByRole('button', { name: 'Gửi báo cáo' }).click()
    await expect(form.getByRole('status')).toContainText('Đã gửi báo cáo')

    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('report-row').filter({ hasText: 'E2E chương 2' }).filter({ hasText: title })
    await expect(row).toContainText('Lý do: Bạo lực, thù ghét: E2E chương 2')
    try {
      await row.getByRole('button', { name: 'Gỡ truyện' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Gỡ truyện' }).click()
      await expect(row).toHaveCount(0)
      await page.goto(`/quan-tri/truyen?duyet=go&q=${encodeURIComponent(title)}`)
      const gone = page.getByTestId('admin-story').filter({ hasText: title })
      await expect(gone).toContainText('Bị gỡ (vi phạm nội dung)')
      await gone.getByRole('button', { name: `Khôi phục ${title}` }).click()
      await expect(gone).toHaveCount(0)
    } finally {
      await page.request.post(`/api/v1/admin/stories/${id}/restore`)
    }
    expect((await page.request.get(`/api/v1/stories/${slug}`)).status()).toBe(200)
  })

  test('độc giả báo cáo người viết bình luận; mod bỏ qua', async ({ page, context, baseURL }, info) => {
    const { person } = target(info)
    await page.goto(`/truyen/${SLUG}/binh-luan`)
    await page.getByTestId('comment').filter({ has: page.getByText(person, { exact: true }) }).first().getByRole('button', { name: 'Báo cáo người này' }).click()
    const form = page.getByRole('dialog', { name: `Báo cáo ${person}` })
    await form.getByRole('button', { name: 'Gửi báo cáo' }).click()
    await expect(form.getByRole('alert')).toHaveText('Chọn một lý do')
    await form.getByLabel('Giả mạo người khác').check()
    await form.getByRole('button', { name: 'Gửi báo cáo' }).click()
    await expect(form.getByRole('status')).toContainText('Đã gửi báo cáo')

    await asRole(context, baseURL!, 'mod')
    await page.goto('/quan-tri')
    const row = page.getByTestId('report-row').filter({ hasText: 'Giả mạo người khác' }).filter({ hasText: person })
    await expect(row.getByRole('button', { name: 'Khóa bình luận' })).toBeVisible()
    await row.getByRole('button', { name: 'Bỏ qua' }).click()
    await expect(row).toHaveCount(0)
  })
})

// A story made here has no chapters, so even approved it is in no list (explore.spec counts 72); afterEach deletes it.
const storyBody = (title: string) => ({ title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'Truyện thử khiếu nại.', coverKey: null })
const CLAIM = { name: 'E2E Chủ Quyền', email: 'chuquyen@example.com', description: 'Tôi là tác giả gốc của truyện này.' }

test.describe('khiếu nại bản quyền', () => {
  let created: string | null = null
  let guest: APIRequestContext | null = null
  test.beforeEach(async ({ playwright, baseURL }) => {
    guest = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  })
  test.afterEach(async ({ page, context, baseURL }) => {
    await guest?.dispose()
    if (!created) return
    await asRole(context, baseURL!, 'admin')
    expect((await page.request.delete(`/api/v1/admin/stories/${created}`)).status(), 'cleanup DELETE must succeed').toBe(204)
    created = null
  })
  async function approvedStory(page: Page, context: BrowserContext, baseURL: string, name: string): Promise<{ slug: string; title: string }> {
    await asRole(context, baseURL, 'author')
    const title = `Khiếu Nại ${name} ${Date.now()}`
    const res = await page.request.post('/api/v1/author/stories', { data: storyBody(title) })
    expect(res.status()).toBe(201)
    const { id, slug } = await res.json()
    created = id
    await asRole(context, baseURL, 'admin')
    expect((await page.request.post(`/api/v1/admin/stories/${id}/approve`)).status()).toBe(204)
    return { slug, title }
  }

  test('độc giả gửi khiếu nại ở trang truyện; admin gỡ truyện, người lạ không thấy, tác giả được báo', async ({ page, context, baseURL }, info) => {
    const s = await approvedStory(page, context, baseURL!, info.project.name)
    await asRole(context, baseURL!, 'reader')
    await page.goto(`/truyen/${s.slug}`)
    await page.getByRole('button', { name: 'Báo vi phạm bản quyền' }).click()
    const form = page.getByRole('dialog')
    await form.getByLabel('Họ tên').fill(CLAIM.name)
    await form.getByLabel('Email liên hệ').fill(CLAIM.email)
    await form.getByLabel('Mô tả vi phạm').fill(CLAIM.description)
    await form.getByLabel('Link bằng chứng (không bắt buộc)').fill('https://example.com/goc')
    await form.getByRole('checkbox', { name: 'Tôi là chủ sở hữu hoặc được ủy quyền' }).click()
    await form.getByRole('button', { name: 'Gửi khiếu nại' }).click()
    await expect(form.getByRole('status')).toHaveText('Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.')

    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('claim-row').filter({ hasText: s.title })
    await expect(row).toContainText(CLAIM.email)
    await expect(row.getByRole('link', { name: 'Mở link bằng chứng' })).toHaveAttribute('href', 'https://example.com/goc')
    await row.getByRole('button', { name: 'Gỡ truyện' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Gỡ truyện' }).click()
    await expect(row).toHaveCount(0)
    expect((await guest!.get(`/api/v1/stories/${s.slug}`)).status()).toBe(404)

    await asRole(context, baseURL!, 'author')
    await page.goto('/thong-bao')
    await expect(page.getByRole('link').filter({ hasText: `Truyện ${s.title} đã bị gỡ do khiếu nại bản quyền.` })).toBeVisible()
  })

  test('bác bỏ: truyện vẫn hiện công khai', async ({ page, context, baseURL }, info) => {
    const s = await approvedStory(page, context, baseURL!, `${info.project.name} bb`)
    await asRole(context, baseURL!, 'reader')
    expect((await page.request.post(`/api/v1/stories/${s.slug}/copyright-claims`, { data: { ...CLAIM, confirm: true } })).status()).toBe(201)
    await asRole(context, baseURL!, 'admin')
    await page.goto('/quan-tri')
    const row = page.getByTestId('claim-row').filter({ hasText: s.title })
    await row.getByRole('button', { name: 'Bác bỏ' }).click()
    await expect(row).toHaveCount(0)
    expect((await guest!.get(`/api/v1/stories/${s.slug}`)).status()).toBe(200)
  })
})
