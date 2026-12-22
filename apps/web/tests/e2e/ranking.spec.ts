import { expect, test } from '@playwright/test'

// The seed gives each window its own leader, thousands of reads ahead, so e2e's own chapter reads cannot reorder them.
test('bảng xếp hạng: mặc định Tuần, mỗi khoảng một truyện đứng đầu', async ({ page }) => {
  await page.goto('/kham-pha?list=rank')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bảng xếp hạng')
  const periods = page.getByRole('group', { name: 'Xếp theo lượt đọc' })
  const first = page.getByTestId('story-row').first()
  await expect(periods.getByRole('button', { name: 'Tuần' })).toHaveAttribute('aria-pressed', 'true')
  await expect(first).toContainText('Hiệp Khách Phương Nam')
  await expect(first).toContainText(/lượt đọc 7 ngày qua/)

  await periods.getByRole('button', { name: 'Ngày' }).click()
  await expect(page).toHaveURL(/period=day/)
  await expect(first).toContainText('Robot Và Mèo')
  await expect(first).toContainText(/lượt đọc hôm nay/)

  await periods.getByRole('button', { name: 'Tháng' }).click()
  await expect(page).toHaveURL(/period=month/)
  await expect(first).toContainText('Học Viện Tinh Linh')
  await expect(first).toContainText(/lượt đọc 30 ngày qua/)

  await periods.getByRole('button', { name: 'Tất cả' }).click()
  await expect(page).not.toHaveURL(/period=/)
  await expect(first).toContainText('Mùa Hạ Năm Ấy')
  await expect(first).toContainText(/lượt đọc$/)
})

test('đọc một chương cộng vào lượt đọc hôm nay', async ({ page }) => {
  const today = async () => {
    const r = await page.request.get(`/api/v1/stories?q=${encodeURIComponent('Quán Trọ Cuối Đường')}&sort=views&period=day`)
    expect(r.ok()).toBe(true)
    return ((await r.json()) as { items: { periodViews: number }[] }).items[0].periodViews
  }
  const before = await today()
  expect((await page.request.get('/api/v1/stories/quan-tro-cuoi-duong/chapters/1')).ok()).toBe(true)
  // At least one: the other project may read the same chapter at the same time.
  expect(await today()).toBeGreaterThanOrEqual(before + 1)
})
