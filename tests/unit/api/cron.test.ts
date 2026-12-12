// @vitest-environment node
// The mock deploy has no backend env: any env read fails loudly here.
vi.mock('@/server/env', () => ({ serverEnv: () => { throw new Error('backend env read') } }))

it('chế độ giả: cron dọn tệp trả 204, không đọc env và không nạp S3 SDK', async () => {
  let loaded = false
  vi.doMock('@/server/storage', async (importOriginal) => {
    loaded = true
    return importOriginal()
  })
  const { GET } = await import('@/app/api/cron/cleanup/route')
  expect((await GET(new Request('http://x/api/cron/cleanup'))).status).toBe(204)
  expect(loaded).toBe(false)
})

it('nạp storage.ts không đọc env; chỉ lúc gọi mới tạo client S3', async () => {
  const storage = await import('@/server/storage')
  await expect(storage.headObject('page/x.webp')).rejects.toThrow('backend env read')
})

it('chế độ giả: tổng R2 có sao lưu 0, không đọc env và không nạp S3 SDK', async () => {
  let loaded = false
  vi.doMock('@/server/storage', async (importOriginal) => {
    loaded = true
    return importOriginal()
  })
  const { storageUsage } = await import('@/server/services/usage')
  expect((await storageUsage()).r2.backupBytes).toBe(0)
  expect(loaded).toBe(false)
})
