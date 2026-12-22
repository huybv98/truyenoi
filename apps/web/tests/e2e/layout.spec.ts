import { expect, test, type Locator, type Page } from '@playwright/test'
import { asRole, type E2ERole } from './roles'

// One page container: content max 1120px plus a 24px gutter, centred. At the 1280px web viewport the content edge is 80px.
const EDGE = (1280 - 1168) / 2 + 24
// Workspace and personal screens drop the 1120px cap (owner's call, 2026-12-13): content runs gutter to gutter.
const WIDE_EDGE = 24

const left = (loc: Locator) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().left))
const right = (loc: Locator) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().right))

const PAGES: [string, E2ERole, (p: Page) => Locator][] = [
  ['/kham-pha', 'reader', (p) => p.getByRole('heading', { level: 1 })],
  ['/truyen/kiem-tam-van-dao', 'reader', (p) => p.getByRole('tablist', { name: 'Nội dung truyện' })],
  ['/truyen/kiem-tam-van-dao/binh-luan', 'reader', (p) => p.getByRole('heading', { level: 1 })],
  ['/tu-truyen', 'reader', (p) => p.getByRole('heading', { level: 1, name: 'Tủ truyện' })],
]

// [path, role, content on the left edge, block that must reach the right edge]
const WIDE: [string, E2ERole, (p: Page) => Locator, ((p: Page) => Locator) | null][] = [
  ['/toi', 'reader', (p) => p.getByRole('navigation', { name: 'Tài khoản' }), (p) => p.getByRole('region', { name: 'Giao diện' })],
  ['/thong-bao', 'reader', (p) => p.getByRole('heading', { level: 1, name: 'Thông báo' }), null],
  ['/tac-gia', 'author', (p) => p.getByRole('heading', { level: 1 }), (p) => p.getByRole('link', { name: 'Tạo truyện mới' })],
  ['/quan-tri', 'admin', (p) => p.getByRole('heading', { level: 1 }), (p) => p.getByRole('region', { name: 'Dung lượng gói miễn phí' })],
  ['/tac-gia/truyen/moi', 'author', (p) => p.getByRole('navigation', { name: 'Đường dẫn' }), (p) => p.getByRole('textbox', { name: 'Tên truyện' })],
  // The editor takes the left column on web; the preview column reaches the right edge.
  ['/tac-gia/truyen/kiem-tam-id/chuong/moi', 'author', (p) => p.getByRole('navigation', { name: 'Đường dẫn' }), (p) => p.getByTestId('chapter-preview')],
]

for (const [path, role, content] of PAGES) {
  test(`web: ${path} chung mép nội dung với header`, async ({ page, context, baseURL }, info) => {
    test.skip(info.project.name !== 'web', 'container 1120px + lề 24px là bố cục web')
    await asRole(context, baseURL!, role)
    await page.goto(path)
    expect(await left(page.getByRole('banner').getByRole('link').first()), 'header').toBe(EDGE)
    expect(await left(content(page).first()), 'nội dung').toBe(EDGE)
  })
}

for (const [path, role, content, wide] of WIDE) {
  test(`web: ${path} trải toàn màn, header cùng mép`, async ({ page, context, baseURL }, info) => {
    test.skip(info.project.name !== 'web', 'bố cục toàn màn là của web')
    await asRole(context, baseURL!, role)
    await page.goto(path)
    expect(await left(page.getByRole('banner').getByRole('link').first()), 'header').toBe(WIDE_EDGE)
    expect(await left(content(page).first()), 'nội dung').toBe(WIDE_EDGE)
    if (wide) expect(await right(wide(page).first()), 'mép phải').toBe(1280 - WIDE_EDGE)
  })
}
