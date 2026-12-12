import { defineConfig, devices } from '@playwright/test'
import { SITE_URL } from './tests/e2e/roles'

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:3100' },
  projects: [
    { name: 'app', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
    { name: 'web', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    // Production server: a plain `next dev` elsewhere in this repo holds Next 16's per-project dev lock.
    command: process.env.CI ? 'pnpm start --port 3100' : 'pnpm build && pnpm start --port 3100',
    env: { ...(process.env as Record<string, string>), SITE_URL },
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
})
