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

/** The config, with or without the owner's google-services.json, whatever lies in the folder. */
const read = (hasFile: boolean, env: Partial<NodeJS.ProcessEnv> = { NODE_ENV: 'development' }) => {
  jest.doMock('node:fs', () => ({ ...jest.requireActual<object>('node:fs'), existsSync: (path: string) => hasFile && path.replaceAll('\\', '/').endsWith('/apps/mobile/google-services.json') }))
  try { return (load('../app.config', env) as { default: ExpoConfig & { mods?: { android?: { manifest?: (props: object) => Promise<{ modResults: Manifest }> } } } }).default } finally { jest.dontMock('node:fs') }
}
interface Item { $: Record<string, string> }
interface Manifest { manifest: { application: (Item & { 'meta-data'?: Item[]; activity: Item[] })[] } }
/** What a build writes into the manifest of the app. */
const application = async (hasFile: boolean, url: string) => {
  const config = read(hasFile, { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: url })
  const activity = [{ $: { 'android:name': '.MainActivity', 'android:configChanges': 'keyboard|uiMode' } }]
  const modResults: Manifest = { manifest: { application: [{ $: { 'android:name': '.MainApplication' }, activity }] } }
  await config.mods?.android?.manifest?.({ ...config, modResults, modRequest: {} })
  return modResults.manifest.application[0]
}

it('HTTP thường chỉ mở cho bản build gọi địa chỉ http:// của máy tính trong nhà', async () => {
  for (const hasFile of [true, false]) {
    const plain = async (url: string) => (await application(hasFile, url)).$['android:usesCleartextTraffic']
    expect(await plain('http://192.168.0.10:3200')).toBe('true')
    expect(await plain('https://x.vn')).toBeUndefined()
    expect(await plain('https://x.vn/http://')).toBeUndefined()
  }
})

it('đổi cỡ chữ của điện thoại không làm app chạy lại từ đầu', async () => {
  for (const url of ['https://x.vn', 'http://192.168.0.10:3200']) {
    for (const hasFile of [true, false]) expect((await application(hasFile, url)).activity[0].$['android:configChanges']).toBe('keyboard|uiMode|fontScale')
  }
})

it('app không xin quyền dùng micro, vẽ đè và máy ảnh', () => {
  const { android, plugins } = (load('../app.config', { NODE_ENV: 'development' }) as { default: ExpoConfig }).default
  expect(android?.blockedPermissions).toEqual(['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW'])
  // This is what makes the plugin block the camera.
  expect(plugins).toContainEqual(['expo-image-picker', expect.objectContaining({ cameraPermission: false })])
})

it('google-services.json có cạnh app.config.ts thì vào bản build, thiếu thì bản build vẫn làm được', () => {
  expect(read(true).android?.googleServicesFile).toBe('./google-services.json')
  expect(read(false).android?.googleServicesFile).toBeUndefined()
  // Every message names this channel; Android shows nothing for one that does not exist.
  expect(read(true).plugins).toContainEqual(['expo-notifications', expect.objectContaining({ defaultChannel: 'default' })])
})

it('bản có Firebase không tự lấy mã nhận thông báo cho người chưa bật', async () => {
  const off = { $: { 'android:name': 'firebase_messaging_auto_init_enabled', 'android:value': 'false' } }
  for (const url of ['https://x.vn', 'http://192.168.0.10:3200']) {
    expect((await application(true, url))['meta-data']).toEqual([off])
    expect((await application(false, url))['meta-data']).toBeUndefined()
  }
})
