import { expect, test } from '@playwright/test'

test('bình luận trùng nguyên văn vừa gửi hoặc nhiều link bị từ chối kèm lý do', async ({ page }, info) => {
  // Unique per project and run: both projects share the reader account, and a reused server keeps earlier comments.
  const body = `Chống spam ${info.project.name} ${Date.now()}`
  await page.goto('/truyen/kiem-tam-van-dao/binh-luan')
  const box = page.getByPlaceholder('Viết bình luận…')
  await box.fill(body)
  await page.getByRole('button', { name: 'Gửi' }).click()
  await expect(page.getByText(body)).toBeVisible()
  await box.fill(body)
  await page.getByRole('button', { name: 'Gửi' }).click()
  await expect(page.getByText('Bạn vừa gửi nội dung này, hãy viết nội dung khác')).toBeVisible()
  await box.fill(`${body} https://a.vn https://b.vn https://c.vn`)
  await page.getByRole('button', { name: 'Gửi' }).click()
  await expect(page.getByText('Nội dung có quá nhiều đường link (tối đa 2)')).toBeVisible()
})
