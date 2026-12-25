import { expect, test } from '@playwright/test'

test('app: chạm 2 lần hiện thanh công cụ', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  await expect(page.getByText('Chạm 2 lần để mở menu')).toBeVisible()
  await page.getByTestId('reader-body').dblclick(); await expect(page.getByText('Chương 312/500 · 62%')).toBeVisible()
  // Visible per Playwright also holds for a bar translated off-screen, so check it really sits inside the viewport.
  const vh = page.viewportSize()!.height
  await expect.poll(async () => { const b = await page.getByText('Chương 312/500 · 62%').boundingBox(); return !!b && b.y >= 0 && b.y + b.height <= vh }).toBe(true)
  await expect.poll(async () => (await page.getByRole('link', { name: 'Quay lại' }).boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(0)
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
  // Opens chapter 1, not "Đọc tiếp": every context is signed in now, and the shared reader's progress may sit on the last chapter.
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao')
  await page.goto('/truyen/kiem-tam-van-dao/chuong/1')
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

test('app: nối chương giữ tối đa 5 chương trong DOM và không nhảy khi bỏ chương đầu', async ({ page }, info) => {
  test.skip(info.project.name !== 'app'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  const body = page.getByTestId('reader-body')
  const sections = page.locator('[data-testid=reader-article] section[data-n]')
  for (let n = 313; n <= 316; n++) {
    await body.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await expect(page.locator(`section[data-n="${n}"]`)).toHaveCount(1)
  }
  await expect(sections).toHaveCount(5)
  // Scroll to the bottom and note where chapter 316 sits; loading 317 drops 312 above it and must not move 316.
  const topOf = (n: number) => body.evaluate((el, k) => el.querySelector(`section[data-n="${k}"]`)!.getBoundingClientRect().top, n)
  const y0 = await body.evaluate((el) => { el.scrollTo(0, el.scrollHeight); return el.querySelector('section[data-n="316"]')!.getBoundingClientRect().top })
  await expect(page.locator('section[data-n="317"]')).toHaveCount(1)
  await expect(sections).toHaveCount(5)
  await expect(page.locator('section[data-n="312"]')).toHaveCount(0)
  expect(Math.abs((await topOf(316)) - y0)).toBeLessThan(2)
})

test('web: cuối chương có bình luận mới nhất và viết được bình luận chương', async ({ page }, info) => {
  test.skip(info.project.name !== 'web'); await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  const block = page.getByRole('region', { name: 'Bình luận mới của chương 312' })
  await expect(block.getByTestId('chapter-comment').first()).toBeVisible()
  // Unique per run: a reused server (and the database) keeps earlier comments, and identical bodies are refused as spam.
  const body = `Bình luận cuối chương ${Date.now()}`
  await block.getByRole('textbox', { name: 'Viết bình luận' }).fill(body)
  await block.getByRole('button', { name: 'Gửi' }).click()
  await expect(block.getByText(body)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Bình luận mới của chương 312' }).getByText(body)).toBeVisible()
})

// The owner's decision of 2026-12-25: a simple hurdle for whoever copies a chapter, and nothing in the way of anyone else.
test('chữ của chương không bôi đen và không sao chép được, bình luận thì được', async ({ page, context }, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/truyen/kiem-tam-van-dao/chuong/312')
  const comment = page.getByTestId('chapter-comment').first().locator('div').last()
  if (info.project.name === 'web') await expect(comment).toBeVisible()
  const section = page.locator('section[data-n="312"]')
  const parts = await section.locator('p, blockquote').allInnerTexts()
  expect(parts.length).toBeGreaterThan(4)
  const copied = async () => { await page.keyboard.press('ControlOrMeta+C'); return page.evaluate(() => navigator.clipboard.readText()) }
  const marked = () => page.evaluate(() => String(getSelection()))
  const expectNone = (text: string) => { for (const part of parts) expect(text).not.toContain(part) }

  await page.evaluate(() => navigator.clipboard.writeText('chưa chép gì'))
  await page.keyboard.press('ControlOrMeta+A')
  const all = await copied()
  expectNone(all)
  if (info.project.name === 'web') expect(all).toContain(await comment.innerText())

  await page.evaluate(() => getSelection()?.removeAllRanges())
  const words = section.locator('p').first()
  const box = (await words.boundingBox())!
  await page.mouse.move(box.x + 5, box.y + 5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 5, box.y + box.height + 60, { steps: 5 })
  await page.mouse.up()
  expect(await marked()).toBe('')
  // In the app this also opens the tools, which then lie over the heading.
  await words.dblclick()
  expect(await marked()).toBe('')

  if (info.project.name !== 'web') return
  await section.getByRole('heading').click({ clickCount: 3 })
  expect(await marked()).toBe('')
  await comment.click({ clickCount: 3 })
  expect((await copied()).trim()).toBe(await comment.innerText())
})
