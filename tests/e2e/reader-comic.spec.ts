import { expect, test } from '@playwright/test'
import { chapterSchema } from '@/lib/api/schemas'

test('ảnh tải khi cuộn tới', async ({ page }) => {
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await expect(page.locator('[data-testid=comic-page] img').first()).toHaveAttribute('loading', 'lazy')
})
test('app: chạm 2 lần, thanh dưới có 3 công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app')
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByTestId('reader-body').dblclick()
  for (const n of ['Mục lục', 'Cài đặt đọc', 'Bình luận']) await expect(page.getByRole('button', { name: n })).toBeVisible()
})
test('lật trang bị khóa (P1)', async ({ page }, info) => {
  test.skip(info.project.name !== 'web')
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
  await page.getByRole('button', { name: 'Cài đặt đọc' }).click()
  await expect(page.getByRole('button', { name: /Lật trang/ })).toBeDisabled()
})
test('cuối chương gắn tải trước 3 ảnh chương sau', async ({ page }) => {
  await page.goto('/truyen/hai-tac-bien-suong/chuong/60')
  // Second-to-last page (the first one watched) ends up 300px below the viewport: inside rootMargin, not yet visible.
  await page.getByTestId('reader-body').evaluate((el) => {
    const pages = el.querySelectorAll('[data-testid=comic-page]')
    const target = pages[pages.length - 2].getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
    el.scrollTop = target - el.clientHeight - 300
  })
  // A chapter too short to scroll would pass the count by luck; make sure we really scrolled.
  expect(await page.getByTestId('reader-body').evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  const next = chapterSchema.parse(await (await page.request.get('/api/v1/stories/hai-tac-bien-suong/chapters/61')).json())
  if (next.kind !== 'comic') throw new Error('expected a comic chapter')
  const hrefs = page.locator('link[rel=prefetch][as=image]')
  await expect(hrefs).toHaveCount(3)
  // Mock page URLs are paths, backend ones are absolute media URLs: compare both as absolute URLs.
  expect(await hrefs.evaluateAll((els) => els.map((e) => (e as HTMLLinkElement).href))).toEqual(next.pages.slice(0, 3).map((p) => new URL(p.url, page.url()).href))
})
