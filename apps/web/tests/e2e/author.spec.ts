import { expect, test, type Request } from '@playwright/test'
import { zipSync } from 'fflate'
import { asRole } from './roles'

// Mock uploads go to /api/v1/mock-upload, backend ones to a presigned S3 URL.
const isUploadPut = (r: Request) => r.method() === 'PUT' && (r.url().includes('/api/v1/mock-upload/') || r.url().includes('X-Amz-Signature='))

test.describe('khu tác giả', () => {
  test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'author') })
  test('đăng chương: soạn, xem trước, nút đăng', async ({ page }, info) => {
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi'); await page.getByLabel('Tên chương').fill('Gió nổi')
    // Phones switch with the Soạn / Xem trước tabs; web shows the preview beside the editor with no button.
    if (info.project.name === 'app') await page.getByRole('button', { name: 'Xem trước' }).first().click()
    else await expect(page.getByRole('button', { name: 'Xem trước' })).toHaveCount(0)
    await expect(page.getByText('Chương chưa được đăng')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible()
  })
  test('tải lại trang: khôi phục chữ chưa lưu', async ({ page }) => {
    const key = 'truyenoi:ban-sao:kiem-tam-id:moi'
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    await page.getByLabel('Tên chương').fill('Chưa lưu'); await page.getByLabel('Nội dung').fill('Đoạn chưa lưu')
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), key)).toContain('Chưa lưu')
    await page.reload()
    await expect(page.getByText('Có bản chưa lưu')).toBeVisible()
    await page.getByRole('button', { name: 'Khôi phục' }).click()
    await expect(page.getByLabel('Tên chương')).toHaveValue('Chưa lưu')
    await expect(page.getByLabel('Nội dung')).toHaveValue('Đoạn chưa lưu')
    await page.evaluate((k) => localStorage.removeItem(k), key)
  })
  test('web: soạn bên trái, xem trước bên phải, không cuộn ngang', async ({ page }, info) => {
    test.skip(info.project.name !== 'web')
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    const edit = (await page.getByTestId('chapter-edit').boundingBox())!, preview = (await page.getByTestId('chapter-preview').boundingBox())!
    expect(edit.x).toBeLessThan(preview.x)
    expect(edit.x + edit.width).toBeLessThanOrEqual(preview.x)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
  test('web: số liệu nằm giữa ô khi ô bị kéo cao theo ô dung lượng', async ({ page }, info) => {
    test.skip(info.project.name !== 'web')
    await page.goto('/tac-gia')
    const gaps = await page.getByTestId('author-stat').first().evaluate((el) => {
      const box = el.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect()
      return { top: t.top - box.top, bottom: box.bottom - t.bottom }
    })
    expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(2)
  })
  test('tạo truyện dưới tên nhóm: trang truyện và form sửa hiện đúng', async ({ page }, info) => {
    const title = `Truyện Nhóm ${info.project.name} ${Date.now()}`
    await page.goto('/tac-gia/truyen/moi')
    await expect(page.getByLabel('Tên tác giả')).not.toHaveValue('')
    await page.getByLabel('Tên truyện').fill(title)
    await page.getByRole('button', { name: 'Nhóm', exact: true }).click()
    await page.getByLabel('Tên tác giả').fill('Mây Thử')
    await expect(page.getByText('Người đọc thấy: Nhóm Mây Thử')).toBeVisible()
    await page.getByTestId('genre-chip').first().click()
    await page.getByRole('button', { name: 'Tạo truyện' }).click()
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/(?!moi)[^/]+$/)
    const id = page.url().split('/').pop()!
    try {
      await page.getByRole('link', { name: 'Xem trang truyện' }).click()
      await expect(page.getByRole('link', { name: 'Nhóm Mây Thử' })).toBeVisible()
      await page.goto(`/tac-gia/truyen/${id}/sua`)
      await expect(page.getByRole('button', { name: 'Nhóm', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByLabel('Tên tác giả')).toHaveValue('Mây Thử')
    } finally {
      expect((await page.request.delete(`/api/v1/author/stories/${id}`)).status()).toBe(204)
    }
  })
  test('trùng tên: cảnh báo trước khi tạo', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi')
    await page.getByLabel('Tên truyện').fill('mua ha nam ay')
    await page.getByTestId('genre-chip').first().click()
    await page.getByRole('button', { name: 'Tạo truyện' }).click()
    const warning = page.getByRole('alert').filter({ hasText: 'Đã có truyện cùng tên' })
    await expect(warning.getByRole('link', { name: /^Mùa Hạ Năm Ấy · / }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Vẫn tạo' })).toBeEnabled()
    // Stops here: going on would leave a story behind.
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/moi$/)
  })
  test('thể loại tối đa 4', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi'); const chips = page.getByTestId('genre-chip')
    for (let i = 0; i < 5; i++) await chips.nth(i).click()
    await expect(page.locator('[data-testid=genre-chip][aria-pressed=true]')).toHaveCount(4)
  })
  test('ảnh bìa PNG được nén WebP trước khi tải lên', async ({ page }) => {
    await page.goto('/tac-gia/truyen/moi')
    const b64 = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 1600
      const g = c.getContext('2d')!; g.fillStyle = '#c33'; g.fillRect(0, 0, 600, 800)
      return c.toDataURL('image/png').split(',')[1]
    })
    const put = page.waitForRequest(isUploadPut)
    await page.getByLabel('Chọn ảnh bìa').setInputFiles({ name: 'bia.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') })
    expect((await put).headers()['content-type']).toBe('image/webp')
    // Playwright exposes no body for Blob uploads; the preview shows the same compressed blob that was uploaded.
    const src = await page.locator('img[src^="blob:"]').getAttribute('src')
    const magic = await page.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u!)).arrayBuffer()); return String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12)) }, src)
    expect(magic).toBe('RIFFWEBP')
  })
  test('tệp WAV được nén MP3 trước khi tải lên', async ({ page }) => {
    // Playwright exposes no body for Blob uploads, so the page records the first bytes it PUTs.
    await page.addInitScript(() => {
      const orig = window.fetch
      window.fetch = async (input, init) => {
        if (init?.method === 'PUT' && init.body instanceof Blob) document.body.dataset.putHead = String(Array.from(new Uint8Array(await init.body.slice(0, 3).arrayBuffer())))
        return orig(input, init)
      }
    })
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    const rate = 44100
    const pcm = Buffer.alloc(rate * 2)
    for (let i = 0; i < rate; i++) pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 12000), i * 2)
    const head = Buffer.alloc(44)
    head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16)
    head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28)
    head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40)
    const put = page.waitForRequest(isUploadPut)
    await page.getByLabel('Chọn tệp audio').setInputFiles({ name: 'giong-doc.wav', mimeType: 'audio/wav', buffer: Buffer.concat([head, pcm]) })
    expect((await put).headers()['content-type']).toBe('audio/mpeg')
    const bytes = (await page.locator('body').getAttribute('data-put-head'))!.split(',').map(Number)
    // An MP3 starts with a frame sync (0xFF) or an ID3 tag; the original WAV starts with "RIFF".
    expect(bytes[0] === 0xff || String.fromCharCode(...bytes) === 'ID3').toBe(true)
    await expect(page.getByText('giong-doc.mp3')).toBeVisible()
  })
  test('nhập zip ảnh trang: bỏ tệp rác, sắp theo tên', async ({ page }) => {
    await page.goto('/tac-gia/truyen/hai-tac-id/chuong/moi')
    // Real PNGs drawn by the browser: page 2 is portrait, page 10 landscape, so the order shows in the previews.
    const png = (w: number, h: number) => page.evaluate(([cw, ch]) => {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch
      const g = c.getContext('2d')!; g.fillStyle = '#36c'; g.fillRect(0, 0, cw, ch)
      return c.toDataURL('image/png').split(',')[1]
    }, [w, h])
    const zip = zipSync({
      'chuong/10.png': Buffer.from(await png(300, 200), 'base64'), 'chuong/2.png': Buffer.from(await png(200, 300), 'base64'),
      '__MACOSX/chuong/._2.png': new Uint8Array([1]), 'chuong/.DS_Store': new Uint8Array([1]), 'chuong/ghi-chu.txt': new Uint8Array([1]),
    })
    await page.getByLabel('Chọn tệp zip').setInputFiles({ name: 'chuong.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) })
    const items = page.getByTestId('page-item')
    await expect(items).toHaveCount(2)
    const first = items.first().locator('img')
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.naturalHeight > img.naturalWidth)).toBe(true)
  })
  test('khung dung lượng có Ảnh và Audio', async ({ page }) => { await page.goto('/tac-gia'); await expect(page.getByText('Ảnh')).toBeVisible(); await expect(page.getByText('Audio')).toBeVisible() })
})

test.describe('khu tác giả: luồng đăng và sửa chương', () => {
  test.beforeEach(async ({ context, baseURL }) => { await asRole(context, baseURL!, 'author') })
  // Mock state is shared by both projects and survives reruns against a reused server (the API has no chapter delete),
  // so numbers derive from the clock: the *12 spacing keeps project and test slots apart, a new second gives new numbers.
  // Read the clock per call (not at module load) so a same-worker retry gets a fresh number. The modulo keeps n under the
  // API's bound (a Postgres integer, MAX_CHAPTER_N); numbers repeat only after ~5.4 years.
  const num = (name: string, slot: 0 | 2 | 4 | 6 | 8 | 10) => 10_000 + (Math.floor(Date.now() / 1000) % 170_000_000) * 12 + slot + (name === 'app' ? 0 : 1)

  test('đăng chương mới: tạo rồi gọi đăng, quay về trang quản lý', async ({ page }, info) => {
    // Really publishing would change kiem-tam-van-dao (story.spec expects chapter 500 newest) and creating a story would
    // change the explore count (explore.spec expects exactly 72), so only the publish call is stubbed; the chapter is created for real.
    const n = num(info.project.name, 0)
    await page.route('**/api/v1/author/chapters/*/publish', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'x', n, title: 'Gió nổi', status: 'published', updatedAt: new Date().toISOString(), publishedAt: new Date().toISOString(), audio: null }) }))
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    await page.getByLabel('Số chương').fill(String(n)); await page.getByLabel('Tên chương').fill('Gió nổi')
    await page.getByLabel('Nội dung').fill('Đoạn một.\n\nĐoạn hai.')
    const publish = page.waitForRequest((r) => r.url().includes('/publish') && r.method() === 'POST')
    await page.getByRole('button', { name: 'Đăng chương' }).click()
    await publish
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id$/)
    await expect(page.getByTestId('author-chapter').filter({ hasText: `Chương ${n}: Gió nổi` })).toBeVisible()
  })

  test('sửa chương nháp: form có sẵn dữ liệu, nút là Đăng chương', async ({ page }, info) => {
    const n = num(info.project.name, 2)
    const res = await page.request.post('/api/v1/author/stories/kiem-tam-id/chapters', { data: { n, title: 'Bản nháp', paragraphs: ['Nội dung nháp'] } })
    expect(res.status()).toBe(201)
    const { id } = await res.json()
    await page.goto(`/tac-gia/chuong/${id}/sua`)
    await expect(page.getByLabel('Tên chương')).toHaveValue('Bản nháp')
    await expect(page.getByLabel('Nội dung')).toHaveValue('Nội dung nháp')
    await expect(page.getByRole('button', { name: 'Đăng chương' })).toBeVisible()
  })

  test('lưu nháp chương mới: ở lại form sửa, nhãn Nháp ở trang quản lý', async ({ page }, info) => {
    const n = num(info.project.name, 4)
    const published: string[] = []
    page.on('request', (r) => { if (r.url().includes('/publish')) published.push(r.url()) })
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    await page.getByLabel('Số chương').fill(String(n)); await page.getByLabel('Tên chương').fill('Nháp thử')
    await page.getByLabel('Nội dung').fill('Một.\n\nHai.')
    await page.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(page.getByText('Đã lưu nháp').first()).toBeVisible()
    await expect(page).toHaveURL(/\/tac-gia\/chuong\/[^/]+\/sua$/)
    await expect(page.getByLabel('Tên chương')).toHaveValue('Nháp thử')
    expect(published).toEqual([])
    await page.goto('/tac-gia/truyen/kiem-tam-id')
    const row = page.getByTestId('author-chapter').filter({ hasText: `Chương ${n}: Nháp thử` })
    await expect(row).toBeVisible()
    await expect(row.getByText('Nháp', { exact: true })).toBeVisible()
  })

  test('nhập tệp docx rồi lưu nháp, mở lại thấy đủ', async ({ page }, info) => {
    const n = num(info.project.name, 6)
    await page.goto('/tac-gia/truyen/kiem-tam-id/chuong/moi')
    await page.getByLabel('Chọn tệp chương').setInputFiles('tests/fixtures/chuong-12.docx')
    await expect(page.getByLabel('Tên chương')).toHaveValue('Gió nổi')
    // Chapter 12 may already exist from the fixture's own number; use a fresh one.
    await page.getByLabel('Số chương').fill(String(n))
    if (info.project.name === 'app') await page.getByRole('button', { name: 'Xem trước' }).click()
    await expect(page.getByTestId('chapter-preview').getByText('Gió nổi')).toBeVisible()
    await page.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(page).toHaveURL(/\/tac-gia\/chuong\/[^/]+\/sua$/)
    await expect(page.getByLabel('Nội dung')).toHaveValue(/Đoạn \*\*một\*\* có chữ đậm/)
  })

  test('hẹn giờ chương nháp rồi hủy hẹn', async ({ page }, info) => {
    const n = num(info.project.name, 8)
    const res = await page.request.post('/api/v1/author/stories/kiem-tam-id/chapters', { data: { n, title: 'Hẹn giờ', paragraphs: ['Nội dung hẹn'] } })
    expect(res.status()).toBe(201)
    const { id } = await res.json()
    await page.goto(`/tac-gia/chuong/${id}/sua`)
    // 08:00 Vietnam time 30 days ahead: a run that fails before cancelling never publishes into the shared story soon.
    const day = new Date(Date.now() + 7 * 3_600_000 + 30 * 86_400_000).toISOString().slice(0, 10)
    await page.getByRole('checkbox', { name: 'Hẹn giờ đăng' }).click()
    await page.getByLabel('Giờ đăng (giờ Việt Nam)').fill(`${day}T08:00`)
    await page.getByRole('button', { name: 'Hẹn đăng' }).click()
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id$/)
    const row = page.getByTestId('author-chapter').filter({ hasText: `Chương ${n}: Hẹn giờ` })
    await expect(row).toContainText(`Hẹn đăng lúc 08:00 ${day.slice(8, 10)}/${day.slice(5, 7)}`)
    await row.getByRole('button', { name: 'Hủy hẹn' }).click()
    await expect(row.getByText('Nháp', { exact: true })).toBeVisible()
  })

  test('nhập nhiều chương: xem trước, bỏ dòng trùng, tạo nháp', async ({ page }, info) => {
    const n = num(info.project.name, 10)
    await page.goto('/tac-gia/truyen/kiem-tam-id')
    await page.getByRole('link', { name: 'Nhập nhiều chương' }).click()
    await expect(page).toHaveURL(/\/tac-gia\/truyen\/kiem-tam-id\/nhap$/)
    const book = `Chương 1: Trùng\nA\nChương ${n}: Mới nhập\nĐoạn một.\nĐoạn hai.`
    await page.getByLabel('Chọn tệp truyện').setInputFiles({ name: 'bo-truyen.txt', mimeType: 'text/plain', buffer: Buffer.from(book) })
    const rows = page.getByTestId('import-row')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('Trùng chương đã có')
    await expect(page.getByRole('checkbox', { name: 'Chọn chương 1', exact: true })).not.toBeChecked()
    await page.getByRole('button', { name: 'Tạo 1 chương nháp' }).click()
    await expect(rows.nth(1)).toContainText('Đã tạo')
    await page.getByRole('link', { name: 'Về trang quản lý truyện' }).click()
    const row = page.getByTestId('author-chapter').filter({ hasText: `Chương ${n}: Mới nhập` })
    await expect(row.getByText('Nháp', { exact: true })).toBeVisible()
  })
})
