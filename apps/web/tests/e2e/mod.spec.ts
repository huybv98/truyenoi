import { expect, test, type APIRequestContext } from '@playwright/test'
import { asRole } from './roles'

// Runs with the moderation specs (after every other spec): reporting and dismissing touch the shared report queue.
// The comment carries the project and the clock (both projects share mock state) and is hidden at the end.
const SLUG = 'kiem-tam-van-dao'

const listed = async (req: APIRequestContext, id: string) =>
  (await (await req.get(`/api/v1/stories/${SLUG}/comments`)).json()).items.some((c: { id: string }) => c.id === id)

test.describe('điều hành viên', () => {
  let leftover: string | null = null
  test.afterEach(async ({ page, context, baseURL }) => {
    if (!leftover) return
    await asRole(context, baseURL!, 'admin')
    expect((await page.request.post(`/api/v1/comments/${leftover}/report`, { data: { reason: 'E2E dọn' } })).status()).toBe(204)
    expect((await page.request.post(`/api/v1/admin/reports/comment/${leftover}/hide`, { data: {} })).status(), 'cleanup hide must succeed').toBe(204)
    leftover = null
  })

  test('thấy màn Kiểm duyệt rút gọn và bỏ qua được báo cáo', async ({ page, context, baseURL }, info) => {
    const body = `E2E mod ${info.project.name} ${Date.now()}`
    // Posted from the mod account: it has its own comment budget (backend: 5 a minute), apart from the reader and author
    // accounts reports.spec posts from in the same run. A reader reports it.
    await asRole(context, baseURL!, 'mod')
    const res = await page.request.post(`/api/v1/stories/${SLUG}/comments`, { data: { body } })
    expect(res.status()).toBe(201)
    const { id } = await res.json()
    leftover = id
    await asRole(context, baseURL!, 'reader')
    expect((await page.request.post(`/api/v1/comments/${id}/report`, { data: { reason: 'E2E mod báo cáo' } })).status()).toBe(204)

    await asRole(context, baseURL!, 'mod')
    await page.goto('/toi')
    await page.getByRole('link', { name: 'Kiểm duyệt' }).click()
    await expect(page).toHaveURL(/\/quan-tri$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Kiểm duyệt' })).toBeAttached()
    await expect(page.getByRole('heading', { name: 'Báo cáo' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Truyện chờ duyệt' })).toBeVisible()
    // Admin-only parts stay hidden: totals, author applications, copyright claims.
    await expect(page.getByText('Chờ xử lý', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Đơn đăng ký tác giả' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Khiếu nại bản quyền' })).toHaveCount(0)

    const row = page.getByTestId('report-row').filter({ hasText: body })
    await expect(row).toContainText('Lý do: E2E mod báo cáo')
    await row.getByRole('button', { name: 'Bỏ qua' }).click()
    await expect(row).toHaveCount(0)
    expect(await listed(page.request, id)).toBe(true)
  })
})
