// @vitest-environment node
import { devLoginUserIds, isLocalDb, seedDatabase } from '../../scripts/seed'
import { mockDb } from '@/server/mock/data'

it('chỉ localhost, 127.0.0.1 và ::1 là DB cục bộ', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) expect(isLocalDb(`postgres://u:p@${host}:5434/truyen`)).toBe(true)
  expect(isLocalDb('postgres://u:p@db.example.com:5432/truyen')).toBe(false)
})
it('seed từ chối xóa DB ở xa khi không có force', async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://u:p@db.example.com:5432/truyen')
  try {
    await expect(seedDatabase({ assets: false })).rejects.toThrow('Refusing to wipe the database at db.example.com')
  } finally {
    vi.unstubAllEnvs()
  }
})
it('seed từ chối đưa tệp lên S3 ở xa, kể cả có force, và chỉ dẫn dùng --no-assets', async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://u:p@localhost:5434/truyen')
  vi.stubEnv('S3_ENDPOINT', 'https://acc.r2.cloudflarestorage.com')
  try {
    for (const force of [false, true]) await expect(seedDatabase({ assets: true, force })).rejects.toThrow('--no-assets')
  } finally {
    vi.unstubAllEnvs()
  }
})
it('mật khẩu dev chỉ tạo cho DB cục bộ; DB ở xa không có tài khoản mật khẩu nào', () => {
  expect(devLoginUserIds('postgres://u:p@localhost:5434/truyen').length).toBe(5)
  expect(devLoginUserIds('postgres://u:p@db.example.com:5432/truyen')).toEqual([])
})
it('có một độc giả đăng nhập được để e2e chạy vai trò reader trên backend thật', () => {
  const ids = devLoginUserIds('postgres://u:p@localhost:5434/truyen')
  const reader = mockDb.users.find((u) => u.role === 'reader')!
  expect(reader.email).toBe('kiem-khach@example.com')
  expect(ids).toContain(reader.id)
})
it('có một điều hành viên đăng nhập được để e2e kiểm màn Kiểm duyệt trên backend thật', () => {
  const mod = mockDb.users.find((u) => u.role === 'mod')!
  expect(mod.email).toBe('phuong-linh@example.com')
  expect(devLoginUserIds('postgres://u:p@localhost:5434/truyen')).toContain(mod.id)
})
