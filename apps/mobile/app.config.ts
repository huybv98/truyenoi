// @ts-expect-error Node runs this file, but the types of Node are not installed: the app itself has nothing of it.
import { existsSync, readFileSync } from 'node:fs'
import type { ExpoConfig } from 'expo/config'
import { AndroidConfig, withAndroidManifest, withEntitlementsPlist, withInfoPlist } from 'expo/config-plugins'

declare const __dirname: string

/** The ID on the project's page at expo.dev, not a secret. Without it the app cannot get push (README.md of the repo, deploy step 13). */
const EAS_PROJECT_ID: string | undefined = undefined

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? ''
const PROFILE = process.env.EAS_BUILD_PROFILE ?? ''

// Expo sets NODE_ENV to production when it bundles a release, and on EAS during every prebuild: also for a development build, which
// gets its address from the computer that runs Metro. Whatever is wrong here would give an app that is built and cannot connect.
if (process.env.NODE_ENV === 'production' && PROFILE !== 'development') {
  if (!API_URL) throw new Error('Thiếu EXPO_PUBLIC_API_URL: bản release phải có địa chỉ server, ví dụ EXPO_PUBLIC_API_URL=https://ten-mien')
  if (!/^https?:\/\/\S*[^\s/]$/.test(API_URL)) {
    throw new Error(`EXPO_PUBLIC_API_URL đang là "${API_URL}": phải bắt đầu bằng https:// viết chữ thường (http:// chỉ để thử trong nhà), không có khoảng trắng và không có dấu / ở cuối`)
  }
  if (PROFILE && !API_URL.startsWith('https://')) {
    throw new Error(`Bản ${PROFILE} đưa cho người dùng nên chỉ nhận địa chỉ https://, còn EXPO_PUBLIC_API_URL đang là "${API_URL}"`)
  }
  // Android's folder keeps what `withPlainHttp` below did or did not write into it. `prebuild` writes the folder again, `export` never
  // reads it.
  const manifest = `${__dirname}/android/app/src/main/AndroidManifest.xml`
  const plain = API_URL.startsWith('http://')
  if (!['prebuild', 'export'].some((command) => process.argv.includes(command))
    && existsSync(manifest) && readFileSync(manifest, 'utf8').includes('android:usesCleartextTraffic="true"') !== plain) {
    throw new Error(`Thư mục android/ ${plain ? 'chưa' : 'còn'} cho phép HTTP thường, không hợp với địa chỉ "${API_URL}". Trong cùng cửa sổ lệnh đã đặt EXPO_PUBLIC_API_URL, chạy lệnh này rồi build lại: pnpm --filter @truyenoi/mobile exec expo prebuild --clean --platform android`)
  }
}

const googleId = (name: 'WEB' | 'IOS', value: string | undefined) => {
  // Not shown: next to the ID on Google's page stands a secret, and what is wrong here may be that.
  if (value && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(value)) throw new Error(`EXPO_PUBLIC_GOOGLE_${name}_CLIENT_ID viết sai dạng: phải là Client ID, kết thúc bằng .apps.googleusercontent.com, không có khoảng trắng`)
  return value
}
const GOOGLE_WEB = googleId('WEB', process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)
const GOOGLE_IOS = googleId('IOS', process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID)
// Both or neither, as src/auth/phone-accounts.ts shows the buttons. Android needs nothing here: Google knows the app by its signing key.
const IOS_SIGN_IN = GOOGLE_WEB && GOOGLE_IOS

const BRAND = '#4f46e5'

// Same families and weights as the web (apps/web/src/app/layout.tsx). Static files: one per weight. The italics are for the
// *words* of a chapter: a browser slants the upright letters by itself, iOS does not.
const font = (fontFamily: string, dir: string, file: string, styles: string[]) => ({
  fontFamily,
  fontDefinitions: styles.map((style) => ({
    path: `./node_modules/@expo-google-fonts/${dir}/${style}/${file}_${style}.ttf`,
    weight: parseInt(style),
    style: style.endsWith('_Italic') ? 'italic' as const : 'normal' as const,
  })),
})
const FONTS = [
  font('Be Vietnam Pro', 'be-vietnam-pro', 'BeVietnamPro', ['400Regular', '500Medium', '600SemiBold', '700Bold', '800ExtraBold', '400Regular_Italic', '700Bold_Italic']),
  font('Lora', 'lora', 'Lora', ['400Regular', '600SemiBold', '700Bold', '400Regular_Italic', '700Bold_Italic']),
]

// Packages bring these for things that the app does not do. What is left, with a reason for each: store/quyen-rieng-tu.md, which the
// owner copies into Google's forms. After a new package look at the merged manifest (`gradlew app:processReleaseMainManifest`).
const BLOCKED_PERMISSIONS = [
  // expo-image-picker, for videos; Expo's template, for the menu of a development build.
  'android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW',
  // expo-file-system, expo-image and expo-image-picker, for files outside the app. The phone's picker hands over the chosen picture without them.
  'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE',
  // expo-notifications, to plan notices again after a restart. Ours all come from the server.
  'android.permission.RECEIVE_BOOT_COMPLETED',
  // expo-network, which does not use it. expo-secure-store, for values behind a fingerprint. expo-application, to learn where an install came from.
  'android.permission.ACCESS_WIFI_STATE', 'android.permission.USE_BIOMETRIC', 'android.permission.USE_FINGERPRINT',
  'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
  // ShortcutBadger in expo-notifications, for a number on the app's icon.
  'android.permission.READ_APP_BADGE', 'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.htc.launcher.permission.READ_SETTINGS', 'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.huawei.android.launcher.permission.CHANGE_BADGE', 'com.huawei.android.launcher.permission.READ_SETTINGS', 'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'com.majeur.launcher.permission.UPDATE_BADGE', 'com.oppo.launcher.permission.READ_SETTINGS', 'com.oppo.launcher.permission.WRITE_SETTINGS',
  'com.sec.android.provider.badge.permission.READ', 'com.sec.android.provider.badge.permission.WRITE',
  'com.sonyericsson.home.permission.BROADCAST_BADGE', 'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'me.everything.badger.permission.BADGE_COUNT_READ', 'me.everything.badger.permission.BADGE_COUNT_WRITE',
]

const config: ExpoConfig = {
  name: 'Truyện Ơi',
  slug: 'truyenoi',
  scheme: 'truyenoi',
  version: '0.1.0',
  platforms: ['android', 'ios'],
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  android: {
    package: 'com.truyenoi.app',
    blockedPermissions: BLOCKED_PERMISSIONS,
    // The middle of icon.png would lose the tip of its bookmark under a round mask; here the book is small enough for any of them.
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: BRAND },
    // From the owner's Firebase project and not in git: EAS has its own copy and names the place. A build without it works, only without push.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? (existsSync(`${__dirname}/google-services.json`) ? './google-services.json' : undefined),
  },
  ios: { bundleIdentifier: 'com.truyenoi.app', ...(IOS_SIGN_IN && { usesAppleSignIn: true }) },
  extra: { eas: { projectId: EAS_PROJECT_ID } },
  plugins: [
    // Without this a release build lists every screen at /_sitemap.
    ['expo-router', { sitemap: false }],
    // Embedded at build time, so the first frame already has them. Android takes the family name from here, iOS from
    // the font file; both then pick the file by fontWeight.
    ['expo-font', { android: { fonts: FONTS }, ios: { fonts: FONTS.flatMap((f) => f.fontDefinitions.map((d) => d.path)) } }],
    // Keeps the stored session out of Android backups: another phone cannot decrypt it.
    ['expo-secure-store', { faceIDPermission: false }],
    // It only plays: the app never asks for the microphone.
    ['expo-audio', { enableBackgroundPlayback: true, recordAudioAndroid: false, microphonePermission: false }],
    // It shows the phone's own picker, which gives the app only the chosen picture: nothing is ever asked.
    ['expo-image-picker', { photosPermission: false, cameraPermission: false, microphonePermission: false }],
    // The channel is the one the server names in every message (apps/web/src/server/expo-push.ts); src/push/register.ts makes it.
    ['expo-notifications', { icon: './assets/notification-icon.png', color: BRAND, defaultChannel: 'default' }],
    ['expo-splash-screen', { image: './assets/icon.png', imageWidth: 200, backgroundColor: BRAND }],
    ...(IOS_SIGN_IN ? [
      // The address with which Google's page returns to the app: the ID, read backwards.
      ['@react-native-google-signin/google-signin', { iosUrlScheme: IOS_SIGN_IN.split('.').reverse().join('.') }] satisfies [string, object],
      'expo-apple-authentication',
    ] : []),
  ],
  experiments: { reactCompiler: true },
}

// Android refuses plain HTTP in a release build. The one exception is a build for a test server at home, whose address has no
// certificate; an app for an https address never gets this. No permission for the local network is needed below target SDK 37.
const withPlainHttp = (own: ExpoConfig) => withAndroidManifest(own, (mod) => {
  AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults).$['android:usesCleartextTraffic'] = 'true'
  return mod
})

// Google's library would fetch a push token at every start, also for people who never turn push on. The app asks for it itself,
// and that works without this (FirebaseMessaging.getToken of firebase-messaging 25.0.1 does not look at the setting).
const withoutOwnToken = (own: ExpoConfig) => withAndroidManifest(own, (mod) => {
  AndroidConfig.Manifest.addMetaDataItemToMainApplication(AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults), 'firebase_messaging_auto_init_enabled', 'false')
  return mod
})

// A new text size of the phone starts the app again, unless it says that it takes the change itself. React Native does: it tells
// JavaScript when the app comes back to the front (DeviceInfoModule.onHostResume), and src/ui/Text.tsx scales by that.
const withTextSize = (own: ExpoConfig) => withAndroidManifest(own, (mod) => {
  const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults)
  if (!$['android:configChanges']?.includes('fontScale')) $['android:configChanges'] += '|fontScale'
  return mod
})

// Expo runs the plugin of expo-apple-authentication for every app in which the package is installed, listed above or not. A build
// that cannot sign in with Apple must stay without both: an app with the right cannot be signed before its ID at Apple has it too.
const withoutAppleRight = (own: ExpoConfig) => withInfoPlist(withEntitlementsPlist(own, (mod) => {
  delete mod.modResults['com.apple.developer.applesignin']
  return mod
}), (mod) => {
  delete mod.modResults.CFBundleAllowMixedLocalizations
  return mod
})

const sized = withTextSize(IOS_SIGN_IN ? config : withoutAppleRight(config))
const built = config.android?.googleServicesFile ? withoutOwnToken(sized) : sized
export default API_URL.startsWith('http://') ? withPlainHttp(built) : built
