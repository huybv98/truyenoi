import { expect, test, type Page } from '@playwright/test'

// Spec 2026-12-20-trinh-phat-nho: one player for the whole app, a small bar outside the listen screen.
const bar = (page: Page) => page.getByRole('region', { name: 'Trình phát nhỏ' })
const audio = <T,>(page: Page, f: (a: HTMLAudioElement) => T) => page.evaluate(f, undefined as never) as Promise<T>
const paused = (page: Page) => page.evaluate(() => document.querySelector('audio')!.paused)
// Client-side navigation, as a link would do: a full page load would end the session by design.
const goClient = (page: Page, url: string) =>
  page.evaluate((u) => (window as unknown as { next: { router: { push(u: string): void } } }).next.router.push(u), url)

async function listenThenLeave(page: Page) {
  await page.goto('/truyen/kiem-tam-van-dao/nghe/305')
  await page.getByRole('button', { name: 'Phát' }).click()
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
  await goClient(page, '/')
  await expect(page).toHaveURL(/\/$/)
  await expect(bar(page)).toBeVisible()
}

test('rời màn nghe về trang chủ thì vẫn phát và thanh nhỏ hiện', async ({ page }) => {
  await listenThenLeave(page)
  await expect.poll(() => paused(page)).toBe(false)
  await expect(bar(page).getByText(/^Chương 305:/)).toBeVisible()
})

test('tạm dừng từ thanh nhỏ', async ({ page }) => {
  await listenThenLeave(page)
  await bar(page).getByRole('button', { name: 'Tạm dừng' }).click()
  await expect.poll(() => paused(page)).toBe(true)
  await expect(bar(page).getByRole('button', { name: 'Phát', exact: true })).toBeVisible()
})

test('bấm thanh nhỏ quay lại màn nghe đúng chương, không tua về đầu', async ({ page }) => {
  await listenThenLeave(page)
  await expect.poll(() => audio(page, () => document.querySelector('audio')!.currentTime)).toBeGreaterThan(0.3)
  const before = await audio(page, () => document.querySelector('audio')!.currentTime)
  await bar(page).getByRole('link', { name: 'Mở màn nghe' }).click()
  await expect(page).toHaveURL(/\/truyen\/kiem-tam-van-dao\/nghe\/305$/)
  await expect(bar(page)).toHaveCount(0)
  expect(await audio(page, () => document.querySelector('audio')!.currentTime)).toBeGreaterThanOrEqual(before)
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
})

test('đóng thì thanh nhỏ biến mất và dừng phát', async ({ page }) => {
  await listenThenLeave(page)
  await bar(page).getByRole('button', { name: 'Đóng trình phát' }).click()
  await expect(bar(page)).toHaveCount(0)
  await expect.poll(() => paused(page)).toBe(true)
})

test('hết chương khi ở trang khác thì phát chương sau tại chỗ', async ({ page }) => {
  await listenThenLeave(page)
  await page.evaluate(() => document.querySelector('audio')!.dispatchEvent(new Event('ended')))
  await expect(bar(page).getByText(/^Chương 306:/)).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(() => paused(page)).toBe(false)
})

test('thanh nhỏ không che menu đáy và thanh công cụ trình đọc', async ({ page }, info) => {
  test.skip(info.project.name !== 'app', 'menu đáy và thanh công cụ nổi chỉ có trên màn hẹp')
  await listenThenLeave(page)
  const overlap = async (other: ReturnType<Page['locator']>) => {
    const [a, b] = [await bar(page).boundingBox(), await other.boundingBox()]
    return !!a && !!b && a.y < b.y + b.height && b.y < a.y + a.height
  }
  await expect.poll(() => overlap(page.getByRole('navigation', { name: 'Menu dưới' }))).toBe(false)
  await goClient(page, '/truyen/kiem-tam-van-dao/chuong/1')
  await expect(bar(page)).toBeVisible()
  // The reader's floating toolbar is open until the reader scrolls; it must sit above the bar.
  const tools = page.getByRole('button', { name: 'Mục lục' }).locator('xpath=ancestor::footer[1]')
  await expect.poll(() => overlap(tools)).toBe(false)
})

test('thanh nhỏ không che cuối footer khi cuộn hết trang (desktop)', async ({ page }, info) => {
  test.skip(info.project.name !== 'web', 'footer chỉ hiện trên màn rộng')
  await listenThenLeave(page)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const footer = page.getByRole('contentinfo')
  await expect.poll(async () => {
    const [b, f] = [await bar(page).boundingBox(), await footer.getByText('© 2026').boundingBox()]
    return !!b && !!f && f.y + f.height <= b.y
  }).toBe(true)
})
