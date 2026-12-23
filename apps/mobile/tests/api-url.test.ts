const load = (file: string, env: Partial<NodeJS.ProcessEnv>): unknown => {
  const before = process.env
  process.env = { ...before, EXPO_PUBLIC_API_URL: undefined, ...env }
  try {
    let loaded: unknown
    jest.isolateModules(() => { loaded = jest.requireActual(file) })
    return loaded
  } finally { process.env = before }
}

it('app gọi địa chỉ đã đặt, không đặt thì gọi máy đang chạy dev', () => {
  expect(load('../src/api/url', { NODE_ENV: 'development' })).toMatchObject({ API_URL: 'http://localhost:3000' })
  expect(load('../src/api/url', { NODE_ENV: 'development', EXPO_PUBLIC_API_URL: 'https://x.vn' })).toMatchObject({ API_URL: 'https://x.vn' })
})

it('bản release thiếu địa chỉ hoặc để trống thì build dừng và nêu tên biến', () => {
  expect(() => load('../app.config', { NODE_ENV: 'production' })).toThrow(/EXPO_PUBLIC_API_URL/)
  expect(() => load('../app.config', { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: '' })).toThrow(/EXPO_PUBLIC_API_URL/)
  expect(() => load('../app.config', { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: 'https://x.vn' })).not.toThrow()
  expect(() => load('../app.config', { NODE_ENV: 'development' })).not.toThrow()
})
