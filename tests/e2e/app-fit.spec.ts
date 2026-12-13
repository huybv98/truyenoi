import { expect, test, type Locator } from '@playwright/test'
import { asRole } from './roles'

// Layout defects found at 375-390px in the style C review; web lays these out differently.
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'app', 'lỗi chỉ có ở màn hẹp') })
// The narrowest common phone; the review saw these at 375px.
test.use({ viewport: { width: 360, height: 780 } })

const top = (loc: Locator) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().top))
// Items of different heights centred on one row share a middle, not a top.
const middle = (loc: Locator) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2) })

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

test.describe('tác giả', () => {
  test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'author') })

  test('form đăng chương: các nút cuối nằm một hàng', async ({ page }) => {
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    // The bottom bar: the innermost box holding both the cancel link and the publish button.
    const bar = page.locator('div').filter({ has: page.getByRole('link', { name: 'Hủy' }) }).filter({ has: page.getByRole('button', { name: 'Đăng chương' }) }).last()
    const mids = [await middle(bar.getByRole('link', { name: 'Hủy' })), await middle(bar.getByRole('button', { name: 'Lưu nháp' })), await middle(bar.getByRole('button', { name: 'Đăng chương' }))]
    expect(Math.max(...mids) - Math.min(...mids)).toBeLessThanOrEqual(1)
  })

  test('khu tác giả: 3 ô thống kê cùng một hàng', async ({ page }) => {
    await page.goto('/tac-gia')
    const tops = await Promise.all(['Truyện', 'Chương đã đăng', 'Lượt đọc'].map((l) => top(page.getByText(l, { exact: true }))))
    expect(new Set(tops).size).toBe(1)
  })

  test('khu tác giả: tên truyện đủ vùng chạm 44px', async ({ page }) => {
    await page.goto('/tac-gia')
    const title = page.getByTestId('author-story').first().getByRole('link').nth(1)
    expect((await title.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
})

test('quản trị: ô trong bảng người dùng không xuống dòng', async ({ page, context, baseURL }) => {
  await asRole(context, baseURL!, 'admin')
  await page.goto('/quan-tri')
  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Email' }) })
  const wrapped = await table.evaluate((t) => {
    const out: string[] = []
    const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent?.trim()) continue
      const r = document.createRange(); r.selectNodeContents(n)
      if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(n.textContent)
    }
    return out
  })
  expect(wrapped).toEqual([])
})
