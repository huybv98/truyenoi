afterEach(() => vi.unstubAllGlobals())

// Offline: a thrown SDK call would send AuthForm's action to the error boundary (typed input lost)
// and leave the other auth buttons disabled forever. An error result goes through authErrorText instead.
it('mất mạng: SDK trả error thay vì ném lỗi', async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
  vi.stubGlobal('fetch', fetch)
  // The SDK keeps the fetch it finds at creation, so the stub must be in place before the module loads.
  vi.resetModules()
  const { authClient } = await import('@/lib/auth-client')
  const r = await authClient.signOut()
  expect(fetch).toHaveBeenCalled()
  expect(r.data).toBeNull()
  expect(r.error).toMatchObject({ status: 503 })
})
