import path from 'node:path'
import { defineConfig } from 'vitest/config'

const url = process.env.TEST_DATABASE_URL ?? 'postgres://truyen:truyen@localhost:5434/truyen_test'
// The local S3 server from docker-compose (service s3), or another one when its port is taken; the bucket is created by globalSetup.
const s3 = process.env.TEST_S3_ENDPOINT ?? 'http://localhost:9000'
const env = {
  MOCK: '0',
  DATABASE_URL: url,
  BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0',
  SITE_URL: 'http://localhost:3000',
  S3_ENDPOINT: s3,
  S3_REGION: 'us-east-1',
  S3_BUCKET: 'truyen-test',
  S3_ACCESS_KEY_ID: 'truyen',
  S3_SECRET_ACCESS_KEY: 'truyen-secret',
  MEDIA_BASE_URL: `${s3}/truyen-test`,
  CRON_SECRET: 'test-cron',
}
// Set on process.env too: globalSetup runs in this process, outside the worker env below.
Object.assign(process.env, env)

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    globals: true,
    // Service tests double as the Repo contract: they run here against Postgres too.
    include: ['tests/db/**/*.test.ts', 'tests/unit/services/**/*.test.ts'],
    globalSetup: ['tests/db/global-setup.ts'],
    setupFiles: ['tests/db/setup.ts'],
    // Files share one database, so they must not run in parallel.
    fileParallelism: false,
    env,
  },
})
