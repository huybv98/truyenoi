import { expect, test } from '@playwright/test'

test('cuộn tải thêm 20 rồi hết', async ({ page }) => {
  await page.goto('/kham-pha')
  await expect(page.getByTestId('story-row')).toHaveCount(20)
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 20000)
  await expect(page.getByText('Đã hiện hết 72 truyện')).toBeVisible()
  await expect(page.getByTestId('story-row')).toHaveCount(72)
})

test('lưới 24 mỗi lần', async ({ page }) => {
  await page.goto('/kham-pha?view=grid')
  await expect(page.getByTestId('story-cell')).toHaveCount(24)
})

test('URL rác không làm sập', async ({ page }) => {
  const r = await page.goto('/kham-pha?page=-1&sort=abc&minChapters=500&maxChapters=50&list=zzz')
  expect(r?.status()).toBe(200)
  await expect(page.getByTestId('story-row')).toHaveCount(20)
})

test('tìm không dấu', async ({ page }) => {
  await page.goto('/kham-pha')
  await page.getByPlaceholder('Tìm theo từ khóa…').fill('kiem tam')
  await expect(page.getByTestId('story-row').first()).toContainText('Kiếm Tâm Vấn Đạo')
  await expect(page).toHaveURL(/q=kiem(\+|%20)tam/)
})

test('danh sách đặt sẵn: tiêu đề, bộ lọc trên URL, bỏ chip', async ({ page }) => {
  await page.goto('/kham-pha?list=comic&type=comic')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Truyện tranh')
  await expect(page.getByRole('button', { name: 'Bộ lọc (1)' })).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ Truyện tranh' }).click()
  await expect(page).not.toHaveURL(/type=comic/)
  await expect(page).not.toHaveURL(/list=/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Khám phá')
})

test('đổi sang lưới giữ bộ lọc, không thêm lịch sử', async ({ page }) => {
  await page.goto('/kham-pha?status=completed')
  const before = await page.evaluate(() => history.length)
  await page.getByRole('button', { name: 'Dạng lưới' }).click()
  await expect(page).toHaveURL(/view=grid/)
  await expect(page).toHaveURL(/status=completed/)
  await expect(page.getByTestId('story-cell').first()).toBeVisible()
  expect(await page.evaluate(() => history.length)).toBe(before)
})

test('bộ lọc: chọn loại truyện áp dụng lên URL', async ({ page }, info) => {
  await page.goto('/kham-pha')
  await page.getByRole('button', { name: 'Bộ lọc' }).click()
  await page.getByRole('button', { name: 'Truyện tranh', exact: true }).click()
  if (info.project.name === 'app') await page.getByRole('button', { name: /^Xem \d+ truyện$/ }).click()
  await expect(page).toHaveURL(/type=comic/)
})

test('thanh dưới sáng mục Truyện tranh', async ({ page }, info) => {
  test.skip(info.project.name !== 'app', 'thanh dưới chỉ có trên app')
  await page.goto('/kham-pha?list=comic&type=comic')
  await expect(page.getByRole('link', { name: 'Truyện tranh' }).and(page.locator('[aria-current=page]'))).toBeVisible()
})

// jsdom cannot evaluate CSS media queries, so the reduced-motion rule of the skeleton is checked in a browser.
test('khung xương ngừng chạy khi giảm chuyển động', async ({ page }) => {
  await page.goto('/kham-pha')
  const anim = () => page.evaluate(() => {
    const el = document.createElement('div')
    el.className = 'u439-bone'
    document.body.append(el)
    const name = getComputedStyle(el).animationName
    el.remove()
    return name
  })
  expect(await anim()).toBe('u439-sh')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await anim()).toBe('none')
})
