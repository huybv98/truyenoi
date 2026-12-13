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
