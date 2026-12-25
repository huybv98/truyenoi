import type { ExpoConfig } from 'expo/config'

// Expo sets NODE_ENV to production when it bundles a release. Without this check that app would call localhost.
if (process.env.NODE_ENV === 'production' && !process.env.EXPO_PUBLIC_API_URL) {
  throw new Error('Thiếu EXPO_PUBLIC_API_URL: bản release phải có địa chỉ server, ví dụ EXPO_PUBLIC_API_URL=https://ten-mien')
}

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
    // expo-image-picker brings this in, for videos.
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
    adaptiveIcon: { foregroundImage: './assets/icon.png', backgroundColor: BRAND },
  },
  ios: { bundleIdentifier: 'com.truyenoi.app' },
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
    ['expo-splash-screen', { image: './assets/icon.png', imageWidth: 200, backgroundColor: BRAND }],
  ],
  experiments: { reactCompiler: true },
}

export default config
