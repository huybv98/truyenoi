import type { ExpoConfig } from 'expo/config'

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

it('HTTP thường chỉ mở cho bản build gọi địa chỉ http:// của máy tính trong nhà', () => {
  const manifestChange = (url: string) => (load('../app.config', { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: url }) as { default: { mods?: { android?: { manifest?: unknown } } } }).default.mods?.android?.manifest
  expect(manifestChange('http://192.168.0.10:3200')).toBeDefined()
  expect(manifestChange('https://x.vn')).toBeUndefined()
  expect(manifestChange('https://x.vn/http://')).toBeUndefined()
})

it('app không xin quyền dùng micro, vẽ đè và máy ảnh', () => {
  const { android, plugins } = (load('../app.config', { NODE_ENV: 'development' }) as { default: ExpoConfig }).default
  expect(android?.blockedPermissions).toEqual(['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW'])
  // This is what makes the plugin block the camera.
  expect(plugins).toContainEqual(['expo-image-picker', expect.objectContaining({ cameraPermission: false })])
})

it('google-services.json có cạnh app.config.ts thì vào bản build, thiếu thì bản build vẫn làm được', () => {
  const read = (hasFile: boolean) => {
    jest.doMock('node:fs', () => ({ ...jest.requireActual<object>('node:fs'), existsSync: (path: string) => hasFile && path.replaceAll('\\', '/').endsWith('/apps/mobile/google-services.json') }))
    try { return (load('../app.config', { NODE_ENV: 'development' }) as { default: ExpoConfig }).default } finally { jest.dontMock('node:fs') }
  }
  expect(read(true).android?.googleServicesFile).toBe('./google-services.json')
  expect(read(false).android?.googleServicesFile).toBeUndefined()
  // Every message names this channel; Android shows nothing for one that does not exist.
  expect(read(true).plugins).toContainEqual(['expo-notifications', expect.objectContaining({ defaultChannel: 'default' })])
})
