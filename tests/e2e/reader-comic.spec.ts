import { expect, test, type Page } from '@playwright/test'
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
const STORY = '/truyen/hai-tac-bien-suong'
const pageImg = (page: Page, n: number, i: number) => page.getByRole('img', { name: `Chương ${n}, trang ${i}` })
const pageMode = (page: Page) => page.addInitScript(() => localStorage.setItem('truyen-reader-comic', JSON.stringify({ mode: 'page' })))
async function comic(page: Page, n: number) {
  const c = chapterSchema.parse(await (await page.request.get(`/api/v1/stories/hai-tac-bien-suong/chapters/${n}`)).json())
  if (c.kind !== 'comic') throw new Error('expected a comic chapter')
  return c
}
async function openSettings(page: Page) {
  const tool = page.getByRole('button', { name: 'Cài đặt đọc' })
  if (!(await tool.isVisible())) await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
  await tool.click()
}

test('lật trang: phím, hướng phải sang trái, nhớ sau khi tải lại', async ({ page }, info) => {
  test.skip(info.project.name !== 'web')
  await page.goto(`${STORY}/chuong/60`)
  await openSettings(page)
  await page.getByRole('button', { name: 'Lật trang' }).click()
  await page.keyboard.press('Escape')
  await expect(pageImg(page, 60, 1)).toBeVisible()
  await expect(page.getByText(/^Trang 1 \/ \d+ · Chương 60\//)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(pageImg(page, 60, 2)).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(pageImg(page, 60, 3)).toBeVisible()
  await openSettings(page)
  await page.getByRole('button', { name: 'Phải → trái' }).click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowLeft')
  await expect(pageImg(page, 60, 4)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(pageImg(page, 60, 3)).toBeVisible()
  await page.reload()
  await expect(pageImg(page, 60, 1)).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(pageImg(page, 60, 2)).toBeVisible()
})
test('app: chạm hai bên lật trang, vuốt, chạm giữa mở menu', async ({ page }, info) => {
  test.skip(info.project.name !== 'app')
  await pageMode(page)
  await page.goto(`${STORY}/chuong/60`)
  await expect(pageImg(page, 60, 1)).toBeVisible()
  const box = await page.getByTestId('comic-pager').boundingBox()
  if (!box) throw new Error('no pager')
  const y = box.y + box.height / 2
  await page.mouse.click(box.x + box.width - 20, y)
  await expect(pageImg(page, 60, 2)).toBeVisible()
  await page.mouse.click(box.x + 20, y)
  await expect(pageImg(page, 60, 1)).toBeVisible()
  await page.mouse.move(box.x + box.width - 40, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 60, y, { steps: 5 })
  await page.mouse.up()
  await expect(pageImg(page, 60, 2)).toBeVisible()
  await page.mouse.click(box.x + box.width / 2, y)
  await expect(page.getByRole('button', { name: 'Mục lục' })).toBeInViewport()
  await expect(page.getByRole('slider', { name: 'Chọn trang' })).toBeInViewport()
})
test('lật trang: qua trang cuối sang chương sau, lùi về trang cuối chương trước, tải trước chương sau', async ({ page }) => {
  const [cur, next] = [await comic(page, 60), await comic(page, 61)]
  const last = cur.pages.length
  await pageMode(page)
  await page.goto(`${STORY}/chuong/60`)
  await expect(pageImg(page, 60, 1)).toBeVisible()
  for (let i = 2; i < last; i++) {
    await page.keyboard.press('ArrowRight')
    await expect(pageImg(page, 60, i)).toBeVisible()
  }
  // Second-to-last page: the next chapter's first 3 images are prefetched, as in scroll mode.
  const hrefs = page.locator('link[rel=prefetch][as=image]')
  await expect(hrefs).toHaveCount(3)
  expect(await hrefs.evaluateAll((els) => els.map((e) => (e as HTMLLinkElement).href))).toEqual(next.pages.slice(0, 3).map((p) => new URL(p.url, page.url()).href))
  await page.keyboard.press('ArrowRight')
  await expect(pageImg(page, 60, last)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(new RegExp(`${STORY}/chuong/61$`))
  await expect(pageImg(page, 61, 1)).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(new RegExp(`${STORY}/chuong/60$`))
  await expect(pageImg(page, 60, last)).toBeVisible()
})
test('lật trang: chạm đúp phóng 2×, đang phóng vuốt không lật, đổi trang về 1×, Ctrl + con lăn phóng', async ({ page }) => {
  await pageMode(page)
  await page.goto(`${STORY}/chuong/60`)
  await expect(pageImg(page, 60, 1)).toBeVisible()
  const zoom = page.getByTestId('comic-zoom')
  const box = await page.getByTestId('comic-pager').boundingBox()
  if (!box) throw new Error('no pager')
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.dblclick(cx, cy)
  await expect(zoom).toHaveAttribute('style', /scale\(2\)/)
  const before = await zoom.getAttribute('style')
  await page.mouse.move(cx + 100, cy)
  await page.mouse.down()
  await page.mouse.move(cx - 100, cy, { steps: 5 })
  await page.mouse.up()
  await expect(zoom).not.toHaveAttribute('style', before ?? '')
  await expect(pageImg(page, 60, 1)).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(pageImg(page, 60, 2)).toBeVisible()
  await expect(zoom).not.toHaveAttribute('style', /scale/)
  await page.mouse.move(cx, cy)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -300)
  await page.keyboard.up('Control')
  await expect(zoom).toHaveAttribute('style', /scale/)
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
