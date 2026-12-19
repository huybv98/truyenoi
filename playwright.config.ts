import { defineConfig, devices } from '@playwright/test'
import { authFile, BACKEND, SITE_URL } from './tests/e2e/roles'

// Every page needs a session, so contexts start as the reader; guest specs opt out with an empty storageState.
const reader = BACKEND ? authFile('reader') : { cookies: [{ name: 'mock_role', value: 'reader', domain: 'localhost', path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' as const }], origins: [] }

const app = { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } }
const web = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
const MODERATION = /(moderation|reports|admin-stories|mod)\.spec\.ts$/
// Turns the shared reader's "Hiện truyện 18+" on and off, which changes every list it sees: after the other specs, and in one
// project only, so two projects never flip it under each other.
const ADULT = /adult\.spec\.ts$/
// Reader settings sync to the same shared account and every new context picks them up (page mode would reach the app project's
// scroll-mode specs), so the specs that change them run here too, for the same reasons.
const READER_SETTINGS = /reader-settings\.spec\.ts$/
// Genres appear in the header menu and filters of every page; adding or reordering them must not race other specs.
const GENRES = /genres\.spec\.ts$/
// Renames the shared reader account, whose name other specs may show.
const PROFILE = /profile\.spec\.ts$/

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:3100', storageState: reader },
  projects: [
    { name: 'app', use: app, testIgnore: [MODERATION, ADULT, READER_SETTINGS, GENRES, PROFILE] },
    { name: 'web', use: web, testIgnore: [MODERATION, ADULT, READER_SETTINGS, GENRES, PROFILE] },
    // Approving, rejecting and taking a story down notify the shared accounts (mock: every role is u1; backend: the seeded author and reader), which
    // would move notifications.spec's bell count mid-test, so these run once every other spec has finished.
    { name: 'app-duyet', use: app, testMatch: MODERATION, dependencies: ['app', 'web'] },
    { name: 'web-duyet', use: web, testMatch: [MODERATION, ADULT, READER_SETTINGS, GENRES, PROFILE], dependencies: ['app', 'web'] },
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
