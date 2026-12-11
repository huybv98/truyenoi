import { expect, test } from '@playwright/test'

test('app: chạm 2 lần hiện thanh công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await expect(page.getByText('Chạm 2 lần để mở menu')).toBeVisible()
  await page.getByTestId('reader-body').dblclick(); await expect(page.getByText('Chương 312/500 · 62%')).toBeVisible()
})
test('app: cuộn nối chương', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await page.getByTestId('reader-body').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(page.getByRole('heading', { name: /Chương 313/ })).toBeVisible()
})
test('app: chương cuối ngừng nối', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/500')
  await page.getByTestId('reader-body').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(page.getByText('Bạn đã đọc tới chương mới nhất')).toBeVisible()
})
test('web: nút công cụ và khung đọc toàn màn', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao/chuong/500')
  await expect(page.getByRole('button', { name: 'Chương sau' })).toBeDisabled()
  await page.getByRole('button', { name: 'Mở công cụ đọc' }).click(); await page.getByRole('button', { name: 'Chữ và màu' }).click()
  await page.getByRole('button', { name: 'Toàn màn' }).click(); await expect(page.getByTestId('reader-article')).toHaveCSS('max-width', 'none')
})
for (const n of ['0', 'abc', '99999']) {
  test(`chương ${n} là 404`, async ({ page }) => {
    const r = await page.goto(`/truyen/kiem-tam-van-dao/chuong/${n}`); expect(r?.status()).toBe(404)
  })
}
test('web: cuối chương có liên kết bình luận chương, trang bình luận lọc theo chương', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await page.getByRole('link', { name: /Bình luận chương 312/ }).click()
  await expect(page).toHaveURL(/binh-luan\?chapter=312/)
  await expect(page.getByText('Chương này hay quá')).toBeVisible()
  await expect(page.getByText('Mong có audio giọng nam')).toHaveCount(0)
})

test('app: URL theo chương đang đọc, quay lại về trang truyện', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao')
  await page.getByRole('link', { name: /Đọc tiếp chương|Đọc từ đầu/ }).click()
  await expect(page).toHaveURL(/\/chuong\/(\d+)$/)
  const first = Number(page.url().match(/(\d+)$/)![1])
  const body = page.getByTestId('reader-body')
  await body.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(page.getByRole('heading', { name: new RegExp(`Chương ${first + 1}:`) })).toBeVisible()
  await body.evaluate((el, n) => el.querySelector(`section[data-n="${n}"]`)?.scrollIntoView(), first + 1)
  await expect(page).toHaveURL(new RegExp(`/chuong/${first + 1}$`))
  await body.evaluate((el) => el.scrollTo(0, 0))
  await expect(page).toHaveURL(new RegExp(`/chuong/${first}$`))
  await page.goBack()
  await expect(page).toHaveURL(/\/truyen\/kiem-tam-van-dao$/)
})
