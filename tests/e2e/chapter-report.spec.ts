import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// Each project reports its own chapter: mock state is shared, and one open report per reader per chapter is the rule.
test('độc giả báo lỗi chương, tác giả thấy và bấm Đã sửa', async ({ page, context, baseURL }, info) => {
  const n = info.project.name.startsWith('web') ? 12 : 11
  const chapterId = `kiem-tam-id:${n}`
  try {
    await page.goto(`/truyen/kiem-tam-van-dao/chuong/${n}`)
    const tool = page.getByRole('button', { name: 'Báo lỗi', exact: true })
    if (!(await tool.isVisible())) await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
    await tool.click()
    const panel = page.getByRole('dialog', { name: 'Báo lỗi chương' })
    await panel.getByRole('button', { name: 'Gửi báo lỗi' }).click()
    await expect(panel.getByRole('alert')).toHaveText('Chọn một lý do')
    await panel.getByLabel('Thiếu hoặc lặp nội dung').check()
    await panel.getByLabel(/Ghi chú/).fill('Đoạn cuối bị lặp')
    await panel.getByRole('button', { name: 'Gửi báo lỗi' }).click()
    await expect(panel.getByRole('status')).toContainText(`Đã gửi báo lỗi chương ${n}`)

    await asRole(context, baseURL!, 'author')
    await page.goto(`/tac-gia/truyen/kiem-tam-id?baoloi=${chapterId}`)
    const row = page.getByTestId('chapter-report').filter({ hasText: `Chương ${n}:` })
    await expect(row).toContainText('Thiếu hoặc lặp nội dung: Đoạn cuối bị lặp')
    await row.getByRole('button', { name: `Đã sửa chương ${n}` }).click()
    await expect(row).toHaveCount(0)
  } finally {
    await asRole(context, baseURL!, 'author')
    await page.request.post(`/api/v1/author/chapters/${encodeURIComponent(chapterId)}/reports/close`)
  }
})
