import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS } from '@truyenoi/api/reader-settings'
import { asRole } from './roles'

// Reader settings belong to the shared reader account (mock: every role is u1; backend: the seeded reader) and every new context
// picks them up (spec 2026-12-13-dong-bo-cai-dat-doc). So playwright.config runs this spec in web-duyet only, after every other
// spec, and each test puts the account back to the defaults; the newer time wins over any save the page still has pending.
test.afterEach(async ({ page }) => {
  const data = { text: DEFAULT_TEXT_SETTINGS, comic: DEFAULT_COMIC_SETTINGS, updatedAt: new Date().toISOString() }
  expect((await page.request.put('/api/v1/me/reader-settings', { data })).status(), 'cleanup PUT must succeed').toBe(200)
})

const STORY = '/truyen/hai-tac-bien-suong'
const pageImg = (page: Page, n: number, i: number) => page.getByRole('img', { name: `Chương ${n}, trang ${i}` })
async function openSettings(page: Page) {
  const tool = page.getByRole('button', { name: 'Cài đặt đọc' })
  if (!(await tool.isVisible())) await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
  await tool.click()
}
const saved = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/v1/me/reader-settings') && r.request().method() === 'PUT')

// Moved from reader-text.spec.ts: "Toàn màn" is now saved to the shared account.
test('web: nút công cụ và khung đọc toàn màn', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('web')); await page.goto('/truyen/kiem-tam-van-dao/chuong/500')
  await expect(page.getByRole('button', { name: 'Chương sau' })).toBeDisabled()
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click(); await page.getByRole('button', { name: 'Chữ và màu' }).click()
  await page.getByRole('button', { name: 'Toàn màn' }).click(); await expect(page.getByTestId('reader-article')).toHaveCSS('max-width', 'none')
})
// Moved from reader-comic.spec.ts: page mode and right-to-left are now saved to the shared account.
test('lật trang: phím, hướng phải sang trái, nhớ sau khi tải lại', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('web'))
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
test('cài đặt chữ theo tài khoản: máy khác mở chương đã đúng cỡ chữ và nền ngay từ HTML server', async ({ page, browser, baseURL }, info) => {
  test.skip(!info.project.name.startsWith('web'))
  await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click()
  await page.getByRole('button', { name: 'Chữ và màu' }).click()
  const put = saved(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Tăng cỡ chữ' }).click()
  await page.getByRole('button', { name: 'Đen', exact: true }).click()
  expect((await put).status()).toBe(200)

  // Another device: no localStorage, and no JavaScript, so only the server render can have applied the account's settings.
  const other = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, javaScriptEnabled: false })
  try {
    await asRole(other, baseURL!, 'reader')
    const p2 = await other.newPage()
    await p2.goto('/truyen/kiem-tam-van-dao/chuong/312')
    await expect(p2.getByTestId('reader-article')).toHaveCSS('font-size', '21px')
    await expect(p2.getByTestId('reader-body').locator('..')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  } finally {
    await other.close()
  }
})

test('kiểu đọc tranh theo tài khoản: máy khác mở thẳng chế độ lật trang', async ({ page, browser, baseURL }, info) => {
  test.skip(!info.project.name.startsWith('web'))
  await page.goto(`${STORY}/chuong/60`)
  await openSettings(page)
  const put = saved(page)
  await page.getByRole('button', { name: 'Lật trang' }).click()
  expect((await put).status()).toBe(200)

  const other = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, javaScriptEnabled: false })
  try {
    await asRole(other, baseURL!, 'reader')
    const p2 = await other.newPage()
    await p2.goto(`${STORY}/chuong/60`)
    await expect(p2.getByTestId('comic-pager')).toBeVisible()
    await expect(pageImg(p2, 60, 1)).toBeVisible()
  } finally {
    await other.close()
  }
})
