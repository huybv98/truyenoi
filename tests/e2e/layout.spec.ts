import { expect, test, type Locator, type Page } from '@playwright/test'
import { asRole, type E2ERole } from './roles'

// One page container: content max 1120px plus a 24px gutter, centred. At the 1280px web viewport the content edge is 80px.
const EDGE = (1280 - 1168) / 2 + 24

const left = (loc: Locator) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().left))

const PAGES: [string, E2ERole, (p: Page) => Locator][] = [
  ['/kham-pha', 'reader', (p) => p.getByRole('heading', { level: 1 })],
  ['/truyen/kiem-tam-van-dao', 'reader', (p) => p.getByRole('tablist', { name: 'Nội dung truyện' })],
  ['/truyen/kiem-tam-van-dao/binh-luan', 'reader', (p) => p.getByRole('heading', { level: 1 })],
  ['/tu-truyen', 'reader', (p) => p.getByRole('heading', { level: 1, name: 'Tủ truyện' })],
  ['/toi', 'reader', (p) => p.getByRole('navigation', { name: 'Tài khoản' })],
  ['/thong-bao', 'reader', (p) => p.getByText('Tính năng P1')],
  ['/tac-gia', 'author', (p) => p.getByRole('heading', { level: 1 })],
  ['/quan-tri', 'admin', (p) => p.getByRole('heading', { level: 1 })],
  ['/tac-gia/truyen/kiem-tam-id/chuong/moi', 'author', (p) => p.getByRole('navigation', { name: 'Đường dẫn' })],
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
