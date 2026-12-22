import { expect, test } from '@playwright/test'
import { asRole } from './roles'

test('tag trên trang truyện mở khám phá lọc theo tag', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao')
  const tag = page.getByRole('link', { name: '#tu luyện' })
  await expect(tag).toBeVisible()
  await tag.click()
  await expect(page).toHaveURL(/\/kham-pha\?tag=tu-luyen/)
  await expect(page.getByText('#tu-luyen')).toBeVisible()
  await expect(page.getByRole('link', { name: /Kiếm Tâm Vấn Đạo/ }).first()).toBeVisible()
})

// The story is the test's own and is deleted at the end; both projects share mock state, so the title is unique.
test('tác giả thêm tag cho truyện, có gợi ý tag đang dùng', async ({ page, context, baseURL }, info) => {
  await asRole(context, baseURL!, 'author')
  const title = `Truyện Tag ${info.project.name} ${Date.now()}`
  const res = await page.request.post('/api/v1/author/stories', { data: { title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'Thử tag.', coverKey: null } })
  expect(res.status()).toBe(201)
  const { id } = await res.json()
  try {
    await page.goto(`/tac-gia/truyen/${id}/sua`)
    const input = page.getByRole('textbox', { name: /^Tag/ })
    await input.fill('Tu lu')
    await page.getByRole('button', { name: '#tu luyện' }).click()
    await input.fill('Xuyên  Không')
    await input.press('Enter')
    const added = page.getByRole('list', { name: 'Tag đã thêm' })
    await expect(added.getByRole('listitem')).toHaveCount(2)
    await page.getByRole('button', { name: 'Bỏ tag tu luyện' }).click()
    await expect(added.getByRole('listitem')).toHaveCount(1)
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
    await expect(page).toHaveURL(new RegExp(`/tac-gia/truyen/${id}$`))
    const story = await (await page.request.get(`/api/v1/author/stories/${id}`)).json()
    expect(story.tags).toEqual(['xuyên không'])
  } finally {
    await page.request.delete(`/api/v1/author/stories/${id}`)
  }
})
