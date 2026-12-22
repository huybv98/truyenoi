// @vitest-environment node
// The mock deploy has no backend env: any env read fails loudly here.
vi.mock('@/server/env', () => ({ serverEnv: () => { throw new Error('backend env read') } }))

afterEach(() => {
  vi.doUnmock('@/server/auth')
  vi.unstubAllEnvs()
})

it('nạp auth.ts và mail.ts không đọc env; chỉ getAuth() mới tạo Better Auth', async () => {
  const { getAuth } = await import('@/server/auth')
  await import('@/server/mail')
  expect(() => getAuth()).toThrow('backend env read')
})

it('chế độ giả: /api/auth trả 404 NOT_FOUND và không nạp Better Auth', async () => {
  vi.stubEnv('MOCK', undefined)
  vi.resetModules()
  let loaded = false
  vi.doMock('@/server/auth', async (importOriginal) => {
    loaded = true
    return importOriginal()
  })
  const { POST } = await import('@/app/api/auth/[...all]/route')
  const r = await POST(new Request('http://x/api/auth/sign-in/email', { method: 'POST' }))
  expect(r.status).toBe(404)
  expect((await r.json()).error.code).toBe('NOT_FOUND')
  expect(loaded).toBe(false)
})
