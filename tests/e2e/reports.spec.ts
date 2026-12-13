import { expect, test, type APIRequestContext, type TestInfo } from '@playwright/test'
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
