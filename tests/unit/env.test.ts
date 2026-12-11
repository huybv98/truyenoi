import { parseServerEnv } from '@/server/env'

const valid = {
  DATABASE_URL: 'postgres://a', BETTER_AUTH_SECRET: 'x'.repeat(32), SITE_URL: 'http://localhost:3000',
  S3_ENDPOINT: 'http://localhost:9000', S3_REGION: 'auto', S3_BUCKET: 'truyen', S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's', MEDIA_BASE_URL: 'http://localhost:9000/truyen', CRON_SECRET: 'c',
}

it('thiếu biến bắt buộc thì báo đúng tên', () => {
  expect(() => parseServerEnv({ ...valid, DATABASE_URL: undefined, S3_BUCKET: '' })).toThrow(/DATABASE_URL.*S3_BUCKET|S3_BUCKET.*DATABASE_URL/)
})
it('nhóm tùy chọn thiếu một biến thì tắt cả nhóm', () => {
  expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id' }).google).toBeUndefined()
})
it('đủ nhóm Google thì bật', () => {
  expect(parseServerEnv({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }).google).toEqual({ clientId: 'id', clientSecret: 's' })
})
it('chế độ giả chạy không cần biến backend', async () => {
  vi.stubEnv('MOCK', undefined)
  vi.stubEnv('DATABASE_URL', undefined)
  const { getRepo } = await import('@/server/repo')
  expect(getRepo().findStoryBySlug).toBeTypeOf('function')
  vi.unstubAllEnvs()
})
