import { expect, test } from '@playwright/test'
import { asRole } from './roles'

test('bình luận trùng nguyên văn vừa gửi hoặc nhiều link bị từ chối kèm lý do', async ({ page, context, baseURL }, info) => {
  // Web only, from the admin account: its three posts must not eat the reader's comment budget (backend: 5 a minute),
  // which story.spec and reader-text.spec spend in the same minute. Unique per run: a reused server keeps old comments.
  test.skip(info.project.name !== 'web')
  await asRole(context, baseURL!, 'admin')
  const body = `Chống spam ${Date.now()}`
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
