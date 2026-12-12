// @vitest-environment node
import { isLocalDb, seedDatabase } from '../../scripts/seed'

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
