import { expect, test, type Locator } from '@playwright/test'

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'mock_role', value: 'reader', domain: 'localhost', path: '/' }])
})

test('app: đủ phần theo thứ tự', async ({ page }) => {
  await page.goto('/')
  const heads = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(heads).toEqual(['Đang đọc', 'BTV đề cử', 'Mới cập nhật', 'Bình luận mới', 'Tiểu thuyết mới', 'Truyện tranh mới', 'Truyện audio mới'])
})

test('khách không có phần Đang đọc', async ({ page, context }) => {
  await context.clearCookies()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2, name: 'BTV đề cử' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Đang đọc' })).toHaveCount(0)
})

test('app có 4 ô lối tắt, web không có', async ({ page }, info) => {
  await page.goto('/')
  const qk = page.getByRole('link', { name: 'Xếp hạng' })
  if (info.project.name === 'app') await expect(qk).toBeVisible()
  else await expect(qk).toBeHidden()
})

test('app: thẻ trong rail canh lề trang 16px, kể cả sau khi cuộn', async ({ page }, info) => {
  test.skip(info.project.name !== 'app', 'rail cuộn ngang chỉ có ở app')
  await page.goto('/')
  const edges = (id: string) => page.getByTestId(`sec-${id}`).evaluate((sec) =>
    [...(sec.firstElementChild?.children ?? [])].map((el) => {
      const r = el.getBoundingClientRect()
      return { left: Math.round(r.left), right: Math.round(r.right) }
    }))
  for (const id of ['picks', 'comments']) {
    await expect.poll(async () => (await edges(id))[0].left).toBe(16)
    await page.getByTestId(`sec-${id}`).evaluate((sec) => {
      const rail = sec.firstElementChild!
      const [a, b] = [...rail.children].map((el) => el.getBoundingClientRect().left)
      rail.scrollBy({ left: b - a })
    })
    await expect.poll(async () => (await edges(id))[1].left).toBe(16)
    expect((await edges(id))[0].right).toBeLessThanOrEqual(0)
  }
})

test('web: header, hero, các phần và footer chung một lề trái', async ({ page }, info) => {
  test.skip(info.project.name !== 'web', 'khung 1120px với lề 28px chỉ có ở web')
  await page.goto('/')
  const left = (loc: Locator) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().left))
  const edge = await left(page.getByRole('banner').getByRole('link').first())
  // Container: 1120px content + 24px gutter, centred in the 1280px viewport.
  expect(edge).toBe((1280 - 1168) / 2 + 24)
  expect(await left(page.getByRole('region', { name: 'Truyện nổi bật' }))).toBe(edge)
  for (const h of await page.getByRole('heading', { level: 2 }).all()) expect(await left(h), await h.textContent() ?? '').toBe(edge)
  for (const id of ['reading', 'picks', 'updated', 'comments', 'newNovels', 'newComics', 'newAudio']) {
    expect(await left(page.locator(`[data-testid="sec-${id}"] > * > :first-child`)), id).toBe(edge)
  }
  expect(await left(page.getByRole('contentinfo').getByRole('link').first())).toBe(edge)
})

test('truyện ở Truyện audio mới mở chế độ nghe', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('sec-newAudio').getByRole('link').first().click()
  await expect(page).toHaveURL(/mode=listen/)
})
