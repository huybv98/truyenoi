import { expect, test } from '@playwright/test'

type Item = { slug: string; rating: number; ratingCount: number }

test('đánh giá cao: truyện đủ 3 lượt đứng trước, trong nhóm theo số sao', async ({ page }) => {
  const items: Item[] = []
  for (const p of [1, 2]) {
    const r = await page.request.get(`/api/v1/stories?sort=rating&pageSize=50&page=${p}`)
    expect(r.ok()).toBe(true)
    items.push(...((await r.json()) as { items: Item[] }).items)
  }
  const enough = items.map((s) => s.ratingCount >= 3)
  expect(enough).toContain(true)
  expect(enough).toContain(false)
  expect(enough.indexOf(false)).toBeGreaterThan(enough.lastIndexOf(true))
  for (const group of [items.filter((s) => s.ratingCount >= 3), items.filter((s) => s.ratingCount < 3)]) {
    const r = group.map((s) => s.rating)
    expect(r).toEqual([...r].sort((a, b) => b - a))
  }
  await page.goto('/kham-pha?sort=rating')
  // The list shows the sort's own figure: the top story's average with one decimal.
  await expect(page.locator(`a[href="/truyen/${items[0].slug}"]`).getByText(`★ ${items[0].rating.toFixed(1)}`)).toBeVisible()
})

const reviews = (page: import('@playwright/test').Page) => page.getByRole('region', { name: /^Đánh giá/ })

test('khối đánh giá: số sao trung bình, 3 review mới nhất, link xem tất cả', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao')
  const block = reviews(page)
  await expect(block.getByRole('heading', { name: /Đánh giá/ })).toContainText(/★ \d\.\d · 4 lượt/)
  await expect(block.getByTestId('review')).toHaveCount(3)
  await expect(block.getByRole('link', { name: 'Xem tất cả 4 đánh giá' })).toBeVisible()
})

test('chưa đọc chương nào thì không chấm được', async ({ page }) => {
  // Neither e2e reader (u1 in mock mode, Kiếm Khách on the backend) has opened this story.
  await page.goto('/truyen/quan-tro-cuoi-duong')
  await expect(reviews(page).getByText('Đọc ít nhất 1 chương để chấm điểm.')).toBeVisible()
  await expect(reviews(page).getByRole('button', { name: 'Chấm điểm của bạn' })).toHaveCount(0)
})

test('chấm, sửa rồi xóa đánh giá', async ({ page }, info) => {
  test.skip(info.project.name !== 'web') // both projects share one reader and one mock store, and a reader has one review per story
  const slug = 'tho-san-bong-dem'
  expect((await page.request.put(`/api/v1/me/progress/${slug}`, { data: { mode: 'read', n: 1 } })).ok()).toBe(true)
  // A reused server may still hold this test's review from an earlier run.
  await page.request.delete(`/api/v1/me/reviews/${slug}`)
  await page.goto(`/truyen/${slug}`)
  const block = reviews(page)
  const heading = block.getByRole('heading', { name: /Đánh giá/ })
  const count = async () => Number(/(\d+) lượt/.exec((await heading.textContent()) ?? '')?.[1] ?? 0)
  const before = await count()

  const body = `Đánh giá thử ${Date.now()}`
  await block.getByRole('button', { name: 'Chấm điểm của bạn' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Gửi đánh giá' })).toBeDisabled()
  await dialog.getByRole('button', { name: '5 sao' }).click()
  await dialog.getByLabel(/Nhận xét/).fill(body)
  await dialog.getByRole('button', { name: 'Gửi đánh giá' }).click()
  const mine = block.getByTestId('my-review')
  await expect(mine.getByText(body)).toBeVisible()
  await expect(mine.getByRole('img', { name: '5 sao' })).toBeVisible()
  await expect(heading).toContainText(`${before + 1} lượt`)

  await mine.getByRole('button', { name: 'Sửa' }).click()
  await dialog.getByRole('button', { name: '3 sao' }).click()
  await dialog.getByRole('button', { name: 'Gửi đánh giá' }).click()
  await expect(mine.getByRole('img', { name: '3 sao' })).toBeVisible()
  await expect(heading).toContainText(`${before + 1} lượt`)

  await mine.getByRole('button', { name: 'Xóa' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa' }).click()
  await expect(block.getByRole('button', { name: 'Chấm điểm của bạn' })).toBeVisible()
  await expect(heading).toContainText(before ? `${before} lượt` : 'Chưa có')
})

test('trang tất cả đánh giá', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao')
  await reviews(page).getByRole('link', { name: 'Xem tất cả 4 đánh giá' }).click()
  await expect(page).toHaveURL(/\/truyen\/kiem-tam-van-dao\/danh-gia$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đánh giá (4)')
  await expect(page.getByTestId('review')).toHaveCount(4)
})
