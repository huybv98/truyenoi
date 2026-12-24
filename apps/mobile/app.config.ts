import type { ExpoConfig } from 'expo/config'

// Expo sets NODE_ENV to production when it bundles a release. Without this check that app would call localhost.
if (process.env.NODE_ENV === 'production' && !process.env.EXPO_PUBLIC_API_URL) {
  throw new Error('Thiếu EXPO_PUBLIC_API_URL: bản release phải có địa chỉ server, ví dụ EXPO_PUBLIC_API_URL=https://ten-mien')
}

const BRAND = '#4f46e5'

// Same families and weights as the web (apps/web/src/app/layout.tsx). Static files: one per weight.
const font = (fontFamily: string, dir: string, file: string, styles: Record<number, string>) => ({
  fontFamily,
  fontDefinitions: Object.entries(styles).map(([weight, name]) => ({
    path: `./node_modules/@expo-google-fonts/${dir}/${weight}${name}/${file}_${weight}${name}.ttf`,
    weight: Number(weight),
  })),
})
const FONTS = [
  font('Be Vietnam Pro', 'be-vietnam-pro', 'BeVietnamPro', { 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }),
  font('Lora', 'lora', 'Lora', { 400: 'Regular', 600: 'SemiBold', 700: 'Bold' }),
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
    ['expo-splash-screen', { image: './assets/icon.png', imageWidth: 200, backgroundColor: BRAND }],
  ],
  experiments: { reactCompiler: true },
}

export default config
