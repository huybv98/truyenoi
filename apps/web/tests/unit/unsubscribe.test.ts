// @vitest-environment node
import { isUnsubscribeToken, unsubscribeToken } from '@/server/unsubscribe'

const env = vi.hoisted(() => ({ betterAuthSecret: 'a'.repeat(32) }))
vi.mock('@/server/env', () => ({ serverEnv: () => env }))

it('chỉ đúng với người được ký', () => {
  const t = unsubscribeToken('u1')
  expect(t).toMatch(/^[\w-]{43}$/)
  expect(isUnsubscribeToken('u1', t)).toBe(true)
  expect(isUnsubscribeToken('u2', t)).toBe(false)
})
it('chuỗi hỏng là sai, không ném', () => {
  for (const t of ['', 'x', 'é'.repeat(43), `${unsubscribeToken('u1')}x`]) expect(isUnsubscribeToken('u1', t)).toBe(false)
})
it('đổi khóa bí mật thì link cũ hết hiệu lực', () => {
  const t = unsubscribeToken('u1')
  env.betterAuthSecret = 'b'.repeat(32)
  expect(isUnsubscribeToken('u1', t)).toBe(false)
})
