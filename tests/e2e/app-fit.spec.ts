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

test('khám phá: chip thể loại không bị cắt giữa chữ', async ({ page }) => {
  await page.goto('/kham-pha')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // A child partly inside an overflow-hidden box is cut mid-word; fully inside or fully outside is fine.
  const cut = await page.locator('body').evaluate((main) => {
    const out: string[] = []
    for (const box of main.querySelectorAll<HTMLElement>('*')) {
      const cs = getComputedStyle(box)
      if (cs.overflowX !== 'hidden' || cs.textOverflow === 'ellipsis') continue
      const b = box.getBoundingClientRect()
      for (const c of box.children) {
        const r = c.getBoundingClientRect()
        if (r.width === 0) continue
        const inside = r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5
        const outside = r.left >= b.right || r.right <= b.left || r.top >= b.bottom || r.bottom <= b.top
        if (!inside && !outside) out.push(c.textContent ?? '')
      }
    }
    return out
  })
  expect(cut).toEqual([])
})
