import { mkdirSync } from 'node:fs'
import { request, type FullConfig } from '@playwright/test'
import { authFile, BACKEND, ROLES, SEED_LOGINS, signInSeed } from './roles'

// Backend only: one session per role, saved once so specs add its cookie instead of signing in again.
export default async function globalSetup(config: FullConfig): Promise<void> {
  if (!BACKEND) return
  const baseURL = config.projects[0]?.use.baseURL
  if (!baseURL) throw new Error('baseURL is not set')
  mkdirSync('tests/e2e/.auth', { recursive: true })
  for (const role of ROLES) {
    const ctx = await request.newContext({ baseURL })
    await signInSeed(ctx, baseURL, SEED_LOGINS[role])
    // The mock reader has reading history; the seeded reader gets one chapter read so home and library specs see the same sections.
    if (role === 'reader') {
      const r = await ctx.put('/api/v1/me/progress/kiem-tam-van-dao', { data: { mode: 'read', n: 1 } })
      if (!r.ok()) throw new Error(`progress: ${r.status()} ${await r.text()}`)
    }
    await ctx.storageState({ path: authFile(role) })
    await ctx.dispose()
  }
  // Better Auth allows 3 sign-ins per 10 s (signInSeed waits out the 4th); the pause gives specs that sign in through the form a fresh window.
  await new Promise((done) => setTimeout(done, 10_000))
}
