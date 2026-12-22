import { expect, test } from '@playwright/test'
import { asRole } from './roles'

// The author owns the seeded notifications in both modes (mock: every role is u1; backend: Minh An).
test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'author') })

test('số trên chuông bằng số dòng chưa đọc trong danh sách', async ({ page }) => {
  await page.goto('/thong-bao')
  // Header and list come from one server render, so they agree even while another project marks rows read.
  const badge = page.getByTestId('bell-count')
  const shown = (await badge.count()) ? Number(await badge.textContent()) : 0
  await expect(page.getByText('Chưa đọc', { exact: true })).toHaveCount(shown)
})

test('web: bấm dòng thì dòng đó đã đọc và chuông trừ 1; đọc hết thì sạch', async ({ page }, info) => {
  // Mutates the shared read state, so one project only; the backend run needs a freshly seeded DB.
  test.skip(info.project.name !== 'web')
  const unread = page.getByText('Chưa đọc', { exact: true })
  const badge = page.getByTestId('bell-count')
  await page.goto('/thong-bao')
  const before = Number(await badge.textContent())
  expect(before).toBeGreaterThan(0)
  // A reply row: opening a chapter marks new-chapter rows by itself, so only a reply proves the click does it.
  const row = page.locator('a[href$="/binh-luan"]').filter({ has: unread }).first()
  const href = (await row.getAttribute('href'))!
  const text = (await row.locator('div div').first().textContent())!
  await row.click()
  await expect(page).toHaveURL(href)
  // Browser back restores the cached page: it must not show the row or the bell as before the click.
  await page.goBack()
  const after = async () => {
    await expect(page.getByRole('link').filter({ hasText: text })).not.toContainText('Chưa đọc')
    if (before > 1) await expect(badge).toHaveText(String(before - 1)); else await expect(badge).toHaveCount(0)
  }
  await after()
  await page.reload()
  await after()
  await page.getByRole('button', { name: 'Đánh dấu đã đọc hết' }).click()
  await expect(unread).toHaveCount(0)
  await expect(badge).toHaveCount(0)
  await page.reload()
  await expect(unread).toHaveCount(0)
  await expect(badge).toHaveCount(0)
})

test('cài đặt thông báo ở màn Tôi: lưu được sau khi tải lại; chế độ giả không có dòng push', async ({ page }, info) => {
  // Account-wide state, so one project only; put back at the end.
  test.skip(info.project.name !== 'web')
  const mail = page.getByRole('switch', { name: /Email tóm tắt mỗi ngày/ })
  const system = page.getByRole('checkbox', { name: 'Hệ thống' })
  await page.goto('/toi')
  // Backend runs have no SMTP or VAPID keys, so the whole box is hidden there.
  test.skip(process.env.MOCK === '0')
  await expect(page.getByRole('switch', { name: /Thông báo trên thiết bị này/ })).toHaveCount(0)
  await mail.click()
  await expect(mail).toBeChecked()
  await system.click()
  await expect(system).not.toBeChecked()
  await page.reload()
  await expect(mail).toBeChecked()
  await expect(system).not.toBeChecked()
  await system.click()
  await expect(system).toBeChecked()
  await mail.click()
  await expect(mail).not.toBeChecked()
})
