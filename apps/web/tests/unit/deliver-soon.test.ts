// @vitest-environment node
const next = vi.hoisted(() => ({ after: vi.fn<(fn: () => Promise<void>) => void>() }))
const env = vi.hoisted((): { vapid?: { publicKey: string; privateKey: string }; expoAccessToken?: string } => ({}))
vi.mock('next/server', () => next)
vi.mock('@/server/env', () => ({ serverEnv: () => env }))

describe('deliverSoon', () => {
  beforeEach(() => { vi.stubEnv('MOCK', '0'); env.vapid = { publicKey: 'p', privateKey: 'k' }; env.expoAccessToken = undefined; next.after.mockReset() })
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it('chạy lượt gửi sau khi đã trả lời; lượt gửi lỗi chỉ ghi log', async () => {
    const { pgRepo } = await import('@/server/db/repo')
    const { deliverSoon } = await import('@/server/services/push')
    const claim = vi.spyOn(pgRepo, 'claimPushes').mockRejectedValue(new Error('db down'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    deliverSoon()
    expect(next.after).toHaveBeenCalledOnce()
    expect(claim).not.toHaveBeenCalled()
    await expect(next.after.mock.calls[0][0]()).resolves.toBeUndefined()
    expect(claim).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalled()
  })
  it('gọi ngoài request (after ném): không ném', async () => {
    const { deliverSoon } = await import('@/server/services/push')
    next.after.mockImplementation(() => { throw new Error('outside a request scope') })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => deliverSoon()).not.toThrow()
  })
  it('chỉ có khóa Expo: vẫn chạy; chế độ giả thì không', async () => {
    env.vapid = undefined
    env.expoAccessToken = 't'
    const { deliverSoon } = await import('@/server/services/push')
    deliverSoon()
    expect(next.after).toHaveBeenCalledOnce()
    vi.stubEnv('MOCK', '1')
    deliverSoon()
    expect(next.after).toHaveBeenCalledOnce()
  })
  it('chưa có khóa nào: không làm gì', async () => {
    env.vapid = undefined
    const { deliverSoon } = await import('@/server/services/push')
    deliverSoon()
    expect(next.after).not.toHaveBeenCalled()
  })
})
