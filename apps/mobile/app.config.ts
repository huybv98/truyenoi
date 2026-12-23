import type { ExpoConfig } from 'expo/config'

// Expo sets NODE_ENV to production when it bundles a release. Without this check that app would call localhost.
if (process.env.NODE_ENV === 'production' && !process.env.EXPO_PUBLIC_API_URL) {
  throw new Error('Thiếu EXPO_PUBLIC_API_URL: bản release phải có địa chỉ server, ví dụ EXPO_PUBLIC_API_URL=https://ten-mien')
}

const BRAND = '#4f46e5'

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
    'expo-router',
    // Keeps the stored session out of Android backups: another phone cannot decrypt it.
    ['expo-secure-store', { faceIDPermission: false }],
    ['expo-splash-screen', { image: './assets/icon.png', imageWidth: 200, backgroundColor: BRAND }],
  ],
  experiments: { reactCompiler: true },
}

export default config
