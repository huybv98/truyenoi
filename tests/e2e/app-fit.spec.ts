import { expect, test } from '@playwright/test'

// Layout defects found at 375-390px in the style C review; web lays these out differently.
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'app', 'lỗi chỉ có ở màn hẹp') })
// The narrowest common phone; the review saw these at 375px.
test.use({ viewport: { width: 360, height: 780 } })

test('rail truyện liên quan: các thẻ cùng một độ rộng', async ({ page }) => {
  await page.goto('/truyen/kiem-tam-van-dao')
  const widths = await page.getByRole('heading', { name: 'Cùng tác giả, cùng thể loại' }).evaluate((h) => {
    const cards = [...h.closest('section')!.querySelectorAll('a[href^="/truyen/"]')]
    // Each card sits in its own rail slot; the slot is the card's parent.
    return cards.map((a) => Math.round(a.parentElement!.getBoundingClientRect().width))
  })
  expect(widths.length).toBeGreaterThan(2)
  expect(new Set(widths)).toEqual(new Set([widths[0]]))
})
