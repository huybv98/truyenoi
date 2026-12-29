import { generateKeyPairSync } from 'node:crypto'
import { parseServerEnv } from '@/server/env'

const valid = {
  DATABASE_URL: 'postgres://a', BETTER_AUTH_SECRET: 'x'.repeat(32), SITE_URL: 'http://localhost:3000',
  S3_ENDPOINT: 'http://localhost:9000', S3_REGION: 'auto', S3_BUCKET: 'truyen', S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's', MEDIA_BASE_URL: 'http://localhost:9000/truyen', CRON_SECRET: 'c',
}

it('thiếu biến bắt buộc thì báo đúng tên', () => {
  expect(() => parseServerEnv({ ...valid, DATABASE_URL: undefined, S3_BUCKET: '' })).toThrow(/DATABASE_URL.*S3_BUCKET|S3_BUCKET.*DATABASE_URL/)
})
it('bí mật ngắn hơn 32 ký tự và URL sai dạng bị báo cùng một lỗi', () => {
  const bad = {
    ...valid, BETTER_AUTH_SECRET: 'x'.repeat(31), SITE_URL: 'localhost:3000', MEDIA_BASE_URL: 'ftp://cdn.example',
    S3_ENDPOINT: 'không phải url', DATABASE_URL: 'mysql://a',
  }
  expect(() => parseServerEnv(bad)).toThrow('Missing or invalid env: DATABASE_URL, BETTER_AUTH_SECRET, SITE_URL, S3_ENDPOINT, MEDIA_BASE_URL')
})
it('nhận postgresql:// và https://', () => {
  const env = parseServerEnv({ ...valid, DATABASE_URL: 'postgresql://u:p@db.example:5432/x', SITE_URL: 'https://truyen.example' })
  expect(env.databaseUrl).toBe('postgresql://u:p@db.example:5432/x')
  expect(env.siteUrl).toBe('https://truyen.example')
})
it('MEDIA_BASE_URL bỏ dấu / ở cuối, để URL tệp không thành //cover/...', () => {
  expect(parseServerEnv({ ...valid, MEDIA_BASE_URL: 'https://truyen-media.x.workers.dev//' }).mediaBaseUrl).toBe('https://truyen-media.x.workers.dev')
  expect(parseServerEnv(valid).mediaBaseUrl).toBe('http://localhost:9000/truyen')
})
it('nhóm tùy chọn thiếu một biến thì tắt cả nhóm', () => {
  expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id' }).google).toBeUndefined()
})
it('đủ nhóm Google thì bật', () => {
  expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }).google).toEqual({ clientId: 'id', clientSecret: 's' })
})
describe('nhóm Apple', () => {
  const pem = (type: 'P-256' | 'P-384') => generateKeyPairSync('ec', { namedCurve: type }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const key = pem('P-256')
  const apple = { APPLE_CLIENT_ID: 'com.truyenoi.web', APPLE_TEAM_ID: 'T', APPLE_KEY_ID: 'K', APPLE_BUNDLE_ID: 'com.truyenoi.app', APPLE_PRIVATE_KEY: key }
  it('đủ năm biến thì bật; khóa dán một dòng với \\n đọc như khóa nhiều dòng', () => {
    const want = { clientId: 'com.truyenoi.web', teamId: 'T', keyId: 'K', bundleId: 'com.truyenoi.app', privateKey: key }
    expect(parseServerEnv({ ...valid, ...apple }).apple).toEqual(want)
    expect(parseServerEnv({ ...valid, ...apple, APPLE_PRIVATE_KEY: key.replaceAll('\n', '\\n') }).apple).toEqual(want)
  })
  it('thiếu một biến bất kỳ thì tắt', () => {
    expect(parseServerEnv(valid).apple).toBeUndefined()
    for (const k of Object.keys(apple)) expect(parseServerEnv({ ...valid, ...apple, [k]: '' }).apple, k).toBeUndefined()
  })
  it('khóa hỏng hoặc sai loại: báo đúng tên lúc khởi động, không in khóa', () => {
    const cut = key.slice(0, 80)
    for (const bad of [cut, 'khong-phai-khoa', pem('P-384')]) {
      expect(() => parseServerEnv({ ...valid, ...apple, APPLE_PRIVATE_KEY: bad })).toThrow(/^Missing or invalid env: APPLE_PRIVATE_KEY$/)
    }
  })
})
it('DIGEST_DAILY_MAX: mặc định 70, 0 là tắt, sai thì báo tên', () => {
  expect(parseServerEnv(valid).digestDailyMax).toBe(70)
  expect(parseServerEnv({ ...valid, DIGEST_DAILY_MAX: '' }).digestDailyMax).toBe(70)
  expect(parseServerEnv({ ...valid, DIGEST_DAILY_MAX: '0' }).digestDailyMax).toBe(0)
  for (const bad of ['-1', '1.5', 'abc']) expect(() => parseServerEnv({ ...valid, DIGEST_DAILY_MAX: bad })).toThrow('DIGEST_DAILY_MAX')
})
it('khóa VAPID: đủ hai khóa mới bật push', () => {
  expect(parseServerEnv({ ...valid, VAPID_PUBLIC_KEY: 'pub' }).vapid).toBeUndefined()
  expect(parseServerEnv({ ...valid, VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'pri' }).vapid).toEqual({ publicKey: 'pub', privateKey: 'pri' })
})
it('EXPO_ACCESS_TOKEN: có thì gửi được cho app, thiếu hoặc rỗng thì không', () => {
  expect(parseServerEnv(valid).expoAccessToken).toBeUndefined()
  expect(parseServerEnv({ ...valid, EXPO_ACCESS_TOKEN: '' }).expoAccessToken).toBeUndefined()
  expect(parseServerEnv({ ...valid, EXPO_ACCESS_TOKEN: 't' }).expoAccessToken).toBe('t')
})
it('chế độ giả chạy không cần biến backend', async () => {
  vi.stubEnv('MOCK', undefined)
  vi.stubEnv('DATABASE_URL', undefined)
  // Fresh module graph, and proof that repo.ts really pulls in the db client: an env read at import time would throw here.
  vi.resetModules()
  let dbLoaded = false
  vi.doMock('@/server/db/client', async (importOriginal) => {
    dbLoaded = true
    return importOriginal()
  })
  try {
    const { getRepo } = await import('@/server/repo')
    const { mockRepo } = await import('@/server/mock/repo')
    expect(dbLoaded).toBe(true)
    expect(getRepo()).toBe(mockRepo)
  } finally {
    vi.doUnmock('@/server/db/client')
    vi.unstubAllEnvs()
  }
})
it('MOCK khác 0 và 1 thì báo lỗi', async () => {
  vi.stubEnv('MOCK', 'true')
  try {
    const { getRepo } = await import('@/server/repo')
    expect(() => getRepo()).toThrow('MOCK must be 0 or 1')
  } finally {
    vi.unstubAllEnvs()
  }
})
