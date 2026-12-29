import type { ExpoConfig } from 'expo/config'

const load = (file: string, env: Partial<NodeJS.ProcessEnv>): unknown => {
  const before = process.env
  process.env = { ...before, EXPO_PUBLIC_API_URL: undefined, EAS_BUILD_PROFILE: undefined, GOOGLE_SERVICES_JSON: undefined, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: undefined, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: undefined, ...env }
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

/** Loads the config beside files that are not really there: the owner's google-services.json, and the manifest of an earlier build. */
const beside = <T,>(files: Record<string, string>, run: () => T): T => {
  const find = (path: string) => Object.keys(files).find((name) => path.replaceAll('\\', '/').endsWith(`/apps/mobile/${name}`))
  jest.doMock('node:fs', () => ({
    ...jest.requireActual<object>('node:fs'),
    existsSync: (path: string) => find(path) !== undefined,
    readFileSync: (path: string) => files[find(path) ?? ''],
  }))
  try { return run() } finally { jest.dontMock('node:fs') }
}

const release = (url: string, env: Partial<NodeJS.ProcessEnv> = {}, files: Record<string, string> = {}) =>
  () => beside(files, () => load('../app.config', { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: url, ...env }))

it('bản release thiếu địa chỉ hoặc để trống thì build dừng và nêu tên biến', () => {
  expect(() => load('../app.config', { NODE_ENV: 'production' })).toThrow(/Thiếu EXPO_PUBLIC_API_URL/)
  expect(release('')).toThrow(/Thiếu EXPO_PUBLIC_API_URL/)
  expect(release('https://x.vn')).not.toThrow()
  expect(() => load('../app.config', { NODE_ENV: 'development' })).not.toThrow()
})

it('bản release có địa chỉ viết sai dạng thì build dừng và nói phải viết thế nào', () => {
  for (const url of ['x.vn', 'HTTPS://x.vn', 'Http://192.168.0.10:3200', ' https://x.vn', 'https://x.vn ', 'https://x .vn', 'https://', 'ftp://x.vn', 'https://x.vn/', 'http://192.168.0.10:3200/']) {
    expect(release(url)).toThrow(/EXPO_PUBLIC_API_URL.*https:\/\/.*chữ thường.*khoảng trắng.*dấu \/ ở cuối/)
  }
  expect(release('http://192.168.0.10:3200')).not.toThrow()
  // `pnpm start` on this computer is nobody's release.
  expect(release('HTTPS://x.vn', { NODE_ENV: 'development' })).not.toThrow()
})

it('bản preview và production của EAS chỉ nhận https://', () => {
  for (const EAS_BUILD_PROFILE of ['preview', 'production']) {
    expect(release('http://192.168.0.10:3200', { EAS_BUILD_PROFILE })).toThrow(new RegExp(`${EAS_BUILD_PROFILE}.*https://`))
    expect(release('https://x.vn', { EAS_BUILD_PROFILE })).not.toThrow()
    expect(release('', { EAS_BUILD_PROFILE })).toThrow(/EXPO_PUBLIC_API_URL/)
  }
})

it('bản development của EAS không cần địa chỉ, vì nó lấy địa chỉ từ máy đang chạy Metro', () => {
  expect(release('', { EAS_BUILD_PROFILE: 'development' })).not.toThrow()
})

describe('thư mục android/ còn lại từ bản cho một địa chỉ khác', () => {
  const manifest = (more: string) => ({ 'android/app/src/main/AndroidManifest.xml': `<manifest><application android:name=".MainApplication"${more}/></manifest>` })
  const open = manifest(' android:usesCleartextTraffic="true"')
  const { argv } = process
  afterEach(() => { process.argv = argv })

  it('còn mở HTTP thường thì bản cho địa chỉ https:// dừng và nói chạy prebuild --clean', () => {
    expect(release('https://x.vn', {}, open)).toThrow(/android\/ còn cho phép.*prebuild --clean/)
  })

  it('chưa mở HTTP thường thì bản cho địa chỉ http:// dừng, vì app sẽ không kết nối được', () => {
    expect(release('http://192.168.0.10:3200', {}, manifest(''))).toThrow(/android\/ chưa cho phép.*prebuild --clean/)
  })

  it('thư mục đúng với địa chỉ và bản dev thì chạy tiếp', () => {
    expect(release('http://192.168.0.10:3200', {}, open)).not.toThrow()
    expect(release('https://x.vn', { NODE_ENV: 'development' }, open)).not.toThrow()
    expect(release('http://192.168.0.10:3200', { NODE_ENV: 'development' }, manifest(''))).not.toThrow()
    expect(release('https://x.vn', {}, manifest(''))).not.toThrow()
    expect(release('https://x.vn', {}, manifest(' android:usesCleartextTraffic="false"'))).not.toThrow()
  })

  it('lệnh tự tạo thư mục đó hoặc không đụng tới nó thì không bị chặn', () => {
    for (const command of ['prebuild', 'export']) {
      process.argv = ['node', 'cli', command, '--platform', 'android']
      expect(release('https://x.vn', {}, open)).not.toThrow()
      expect(release('http://192.168.0.10:3200', {}, manifest(''))).not.toThrow()
    }
  })

  it('lệnh build trên thư mục đó thì dừng, chưa có thư mục thì chạy tiếp', () => {
    // The second is what Gradle calls for a release build.
    for (const command of ['run:android', 'export:embed']) {
      process.argv = ['node', 'cli', command, '--platform', 'android']
      expect(release('https://x.vn', {}, open)).toThrow(/prebuild --clean/)
      expect(release('http://192.168.0.10:3200', {}, manifest(''))).toThrow(/prebuild --clean/)
      expect(release('http://192.168.0.10:3200')).not.toThrow()
    }
  })

  it('lời báo nói phải đặt địa chỉ trong cùng cửa sổ lệnh, vì prebuild cũng đọc nó', () => {
    expect(release('http://192.168.0.10:3200', {}, manifest(''))).toThrow(/cùng cửa sổ lệnh.*EXPO_PUBLIC_API_URL.*prebuild --clean/)
  })
})

/** The config, with or without the owner's google-services.json, whatever lies in the folder. */
const read = (hasFile: boolean, env: Partial<NodeJS.ProcessEnv> = { NODE_ENV: 'development' }) => beside(
  hasFile ? { 'google-services.json': '{}' } : {},
  () => (load('../app.config', env) as { default: ExpoConfig & { mods?: { android?: { manifest?: (props: object) => Promise<{ modResults: Manifest }> } } } }).default,
)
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
    expect(await plain('https://x.vn/http://y')).toBeUndefined()
  }
})

it('đổi cỡ chữ của điện thoại không làm app chạy lại từ đầu', async () => {
  for (const url of ['https://x.vn', 'http://192.168.0.10:3200']) {
    for (const hasFile of [true, false]) expect((await application(hasFile, url)).activity[0].$['android:configChanges']).toBe('keyboard|uiMode|fontScale')
  }
})

it('app không xin những quyền mà các gói mang theo nhưng app không dùng', () => {
  const { android, plugins } = (load('../app.config', { NODE_ENV: 'development' }) as { default: ExpoConfig }).default
  // A permission that is missing here comes back into the app without a word, and the answers in store/quyen-rieng-tu.md are wrong.
  expect(android?.blockedPermissions?.toSorted()).toEqual([
    'android.permission.ACCESS_WIFI_STATE',
    'android.permission.READ_APP_BADGE',
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.RECEIVE_BOOT_COMPLETED',
    'android.permission.RECORD_AUDIO',
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.USE_BIOMETRIC',
    'android.permission.USE_FINGERPRINT',
    'android.permission.WRITE_EXTERNAL_STORAGE',
    'com.anddoes.launcher.permission.UPDATE_COUNT',
    'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
    'com.htc.launcher.permission.READ_SETTINGS',
    'com.htc.launcher.permission.UPDATE_SHORTCUT',
    'com.huawei.android.launcher.permission.CHANGE_BADGE',
    'com.huawei.android.launcher.permission.READ_SETTINGS',
    'com.huawei.android.launcher.permission.WRITE_SETTINGS',
    'com.majeur.launcher.permission.UPDATE_BADGE',
    'com.oppo.launcher.permission.READ_SETTINGS',
    'com.oppo.launcher.permission.WRITE_SETTINGS',
    'com.sec.android.provider.badge.permission.READ',
    'com.sec.android.provider.badge.permission.WRITE',
    'com.sonyericsson.home.permission.BROADCAST_BADGE',
    'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
    'me.everything.badger.permission.BADGE_COUNT_READ',
    'me.everything.badger.permission.BADGE_COUNT_WRITE',
  ])
  // This is what makes the plugin block the camera.
  expect(plugins).toContainEqual(['expo-image-picker', expect.objectContaining({ cameraPermission: false })])
})

it('google-services.json có cạnh app.config.ts thì vào bản build, thiếu thì bản build vẫn làm được', () => {
  expect(read(true).android?.googleServicesFile).toBe('./google-services.json')
  expect(read(false).android?.googleServicesFile).toBeUndefined()
  // EAS never gets the file from git: it puts its own copy somewhere on the build server and names the place.
  expect(read(false, { NODE_ENV: 'development', GOOGLE_SERVICES_JSON: '/tmp/eas/google-services.json' }).android?.googleServicesFile).toBe('/tmp/eas/google-services.json')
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

describe('mã đăng nhập Google và Apple', () => {
  const WEB = '12-web.apps.googleusercontent.com'
  const IOS = '12-ios.apps.googleusercontent.com'
  const withIds = (web?: string, ios?: string) =>
    (load('../app.config', { NODE_ENV: 'development', EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: web, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ios }) as { default: ExpoConfig }).default
  const GOOGLE = '@react-native-google-signin/google-signin'
  const APPLE = 'expo-apple-authentication'
  const signIn = ({ ios, plugins }: ExpoConfig) => ({ apple: ios?.usesAppleSignIn, plugins: plugins?.filter((plugin) => [GOOGLE, APPLE].includes(String(Array.isArray(plugin) ? plugin[0] : plugin))) })

  it('không có mã, hoặc iPhone chưa đủ hai mã: cấu hình đúng như hôm nay', () => {
    const today = withIds()
    expect(signIn(today)).toEqual({ apple: undefined, plugins: [] })
    expect(today.ios).toEqual({ bundleIdentifier: 'com.truyenoi.app' })
    for (const own of [withIds(''), withIds(WEB), withIds(undefined, IOS), withIds('', IOS)]) expect(JSON.stringify(own)).toBe(JSON.stringify(today))
  })

  it('đủ hai mã: iPhone nhận địa chỉ trở về của Google và quyền Đăng nhập với Apple', () => {
    expect(signIn(withIds(WEB, IOS))).toEqual({ apple: true, plugins: [[GOOGLE, { iosUrlScheme: 'com.googleusercontent.apps.12-ios' }], APPLE] })
  })

  it('Expo tự thêm phần của Apple cho mọi app có cài gói: bản không đủ mã bỏ lại, bản đủ mã giữ', async () => {
    type Mod = (props: object) => Promise<{ modResults: object }>
    // As Expo does it: after all plugins of the app, so ours has to come later in the chain.
    const plugin = jest.requireActual<{ default(own: ExpoConfig): ExpoConfig & { mods: { ios: Record<'entitlements' | 'infoPlist', Mod> } } }>('expo-apple-authentication/app.plugin.js')
    const written = async (own: ExpoConfig) => {
      const full = plugin.default(own)
      const run = async (mod: 'entitlements' | 'infoPlist') => (await full.mods.ios[mod]({ ...full, modResults: { other: 1 }, modRequest: {} })).modResults
      return [await run('entitlements'), await run('infoPlist')]
    }
    for (const own of [withIds(), withIds(WEB), withIds(undefined, IOS)]) expect(await written(own)).toEqual([{ other: 1 }, { other: 1 }])
    expect((await written(withIds(WEB, IOS)))[0]).toEqual({ other: 1, 'com.apple.developer.applesignin': ['Default'] })
  })

  it('mã viết sai dạng thì build dừng, nêu tên biến và không in ra giá trị, vì có thể là khóa bí mật dán nhầm', () => {
    for (const bad of ['GOCSPX-bi-mat', ` ${WEB}`, `https://${WEB}`, `${WEB}/`]) {
      for (const [name, run] of [['WEB', () => withIds(bad, IOS)], ['IOS', () => withIds(WEB, bad)]] as const) {
        expect(run).toThrow(`EXPO_PUBLIC_GOOGLE_${name}_CLIENT_ID`)
        expect(run).not.toThrow(bad)
      }
    }
  })
})
