import { expect, test } from '@playwright/test'

// Short window so the short mock chapter scrolls. Web only, on a story no other spec reads, at its last chapter: progress
// never moves backwards, so another run or project cannot hold the shared reader's progress past this chapter.
test.use({ viewport: { width: 1280, height: 480 } })
const CHAPTER = '/truyen/huyet-kiem-ca/chuong/30'

test('web: Đọc tiếp mở lại đúng chỗ đang đọc trong chương, đường khác mở đầu chương', async ({ page }, info) => {
  test.skip(info.project.name !== 'web')
  await page.goto(CHAPTER)
  const body = page.getByTestId('reader-body')
  await expect(page.getByRole('heading', { name: /Chương 30:/ })).toBeVisible()
  const saved = page.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/me/progress/huyet-kiem-ca') && /"offset":0\.[1-9]/.test(r.postData() ?? ''))
  await body.evaluate((el) => { el.scrollTop = 160 })
  const offset = JSON.parse((await saved).postData()!).offset as number
  await saved.then((r) => r.response())

  await page.goto('/truyen/huyet-kiem-ca')
  await page.getByRole('link', { name: 'Đọc tiếp chương 30' }).first().click()
  await expect(page).toHaveURL(/chuong\/30\?tiep=1$/)
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
  const share = await body.evaluate((el) => {
    const s = el.querySelector('section[data-n="30"]')!.getBoundingClientRect()
    return (el.getBoundingClientRect().top - s.top) / s.height
  })
  expect(Math.abs(share - offset)).toBeLessThan(0.03)

  await page.goto(CHAPTER)
  await expect(page.getByRole('heading', { name: /Chương 30:/ })).toBeVisible()
  expect(await body.evaluate((el) => el.scrollTop)).toBe(0)
})
