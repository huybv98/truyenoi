import { expect, test, type Page } from '@playwright/test'

// "Hiện truyện 18+" belongs to the shared reader account (mock: every role is u1), so playwright.config runs this spec in web-duyet
// only, after every other spec; each test turns the setting back off.
test.afterEach(async ({ page }) => {
  expect((await page.request.put('/api/v1/me/settings', { data: { showAdult: false } })).status(), 'cleanup PUT must succeed').toBe(200)
})

async function search(page: Page, q: string) {
  await page.goto(`/kham-pha?q=${encodeURIComponent(q)}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  return page.getByTestId('story-row')
}

test('truyện 18+: không có trong danh sách, mở link gặp màn chắn, đồng ý thì hiện kèm nhãn', async ({ page }) => {
  await expect(await search(page, 'Đêm Trắng')).toHaveCount(0)
  for (const path of ['/truyen/huyet-nguyet-lau/chuong/1', '/truyen/huyet-nguyet-lau/nghe/1', '/truyen/dem-trang-sai-gon/binh-luan', '/truyen/dem-trang-sai-gon']) {
    await page.goto(path)
    await expect(page.getByText('Truyện có nội dung dành cho người từ 18 tuổi'), path).toBeVisible()
  }
  await page.getByRole('button', { name: 'Tôi đã đủ 18 tuổi, tiếp tục' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Đêm Trắng Sài Gòn' })).toBeVisible()
  await expect(page.getByText('18+', { exact: true }).first()).toBeVisible()
  const rows = await search(page, 'Đêm Trắng')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('18+')
})
