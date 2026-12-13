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
