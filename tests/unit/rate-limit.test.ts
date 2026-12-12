// @vitest-environment node
import { mockRepo } from '@/server/mock/repo'
import { rateLimit } from '@/server/rate-limit'

// The mock deploy has no backend env: any env read fails loudly here.
vi.mock('@/server/env', () => ({ serverEnv: () => { throw new Error('backend env read') } }))

it('chế độ giả không bao giờ chặn', async () => {
  const hit = vi.spyOn(mockRepo, 'hitRateLimit')
  for (let i = 0; i < 20; i++) await expect(rateLimit('comment:u1', 5, 60)).resolves.toBeUndefined()
  // Mock mode returns before touching the repo, so e2e and the mock deploy are never throttled.
  expect(hit).not.toHaveBeenCalled()
})
