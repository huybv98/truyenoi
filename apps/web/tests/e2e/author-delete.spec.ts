import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// The story is the test's own (pending, so in no public list) and is deleted by the test itself; the title carries the
// project and the clock because both projects share mock state.
test('tác giả xóa chương rồi xóa truyện của mình', async ({ page, context, baseURL }, info) => {
  await asRole(context, baseURL!, 'author')
  const title = `Truyện Xóa ${info.project.name} ${Date.now()}`
  const res = await page.request.post('/api/v1/author/stories', { data: { title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'Thử xóa.', coverKey: null } })
  expect(res.status()).toBe(201)
  const { id } = await res.json()
  let gone = false
  try {
    for (const n of [1, 2]) {
      const c = await page.request.post(`/api/v1/author/stories/${id}/chapters`, { data: { n, title: `Chương thử ${n}`, paragraphs: ['Một đoạn.'] } })
      expect(c.status()).toBe(201)
      expect((await page.request.post(`/api/v1/author/chapters/${(await c.json()).id}/publish`)).status()).toBe(200)
    }
    await page.goto(`/tac-gia/truyen/${id}`)
    await expect(page.getByTestId('author-chapter')).toHaveCount(2)
    await page.getByRole('button', { name: 'Xóa chương 2' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('không khôi phục được')
    await dialog.getByRole('button', { name: 'Xóa chương' }).click()
    await expect(page.getByTestId('author-chapter')).toHaveCount(1)
    expect((await (await page.request.get(`/api/v1/author/stories/${id}/chapters`)).json()).total).toBe(1)

    await page.getByRole('button', { name: 'Xóa truyện' }).click()
    const confirm = dialog.getByRole('button', { name: 'Xóa truyện' })
    await dialog.getByLabel('Gõ đúng tên truyện để xác nhận').fill('sai tên')
    await expect(confirm).toBeDisabled()
    await dialog.getByLabel('Gõ đúng tên truyện để xác nhận').fill(title)
    await confirm.click()
    await expect(page).toHaveURL(/\/tac-gia$/)
    gone = true
    expect((await page.request.get(`/api/v1/author/stories/${id}`)).status()).toBe(404)
  } finally {
    if (!gone) await page.request.delete(`/api/v1/author/stories/${id}`)
  }
})
