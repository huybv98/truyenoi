import { readFileSync } from 'node:fs'
import type { APIRequestContext, BrowserContext } from '@playwright/test'

// MOCK=0: the suite runs against a seeded Postgres (pnpm db:seed) instead of the mock store.
export const BACKEND = process.env.MOCK === '0'
// Better Auth checks Origin against SITE_URL, so on MOCK=0 it must be the Playwright server's own URL.
export const SITE_URL = BACKEND ? 'http://localhost:3100' : 'http://localhost:3000'

export const ROLES = ['reader', 'author', 'mod', 'admin'] as const
export type E2ERole = (typeof ROLES)[number]

// Seeded accounts with the README's dev password (scripts/seed.ts DEV_LOGINS).
export const SEED_PASSWORD = 'matkhau-dev'
export const SEED_LOGINS: Record<E2ERole, string> = { reader: 'kiem-khach@example.com', author: 'minhan@example.com', mod: 'phuong-linh@example.com', admin: 'thu-ha@example.com' }
export const authFile = (role: E2ERole) => `tests/e2e/.auth/${role}.json`

type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>

// Mock: the role cookie is the login. Backend: the session cookie global-setup saved for that role's seeded account.
export async function asRole(context: BrowserContext, baseURL: string, role: E2ERole): Promise<void> {
  if (!BACKEND) return context.addCookies([{ name: 'mock_role', value: role, url: baseURL }])
  const state: StorageState = JSON.parse(readFileSync(authFile(role), 'utf8'))
  await context.addCookies(state.cookies)
}

// Better Auth allows 3 sign-ins per 10 s per IP; global-setup and tests that need a session of their own share that budget.
export async function signInSeed(req: APIRequestContext, baseURL: string, email: string): Promise<void> {
  for (let i = 0; ; i++) {
    const r = await req.post('/api/auth/sign-in/email', { data: { email, password: SEED_PASSWORD }, headers: { origin: baseURL } })
    if (r.ok()) return
    if (r.status() !== 429 || i === 3) throw new Error(`sign-in ${email}: ${r.status()} ${await r.text()}`)
    await new Promise((done) => setTimeout(done, (Number(r.headers()['x-retry-after']) || 10) * 1000))
  }
}
