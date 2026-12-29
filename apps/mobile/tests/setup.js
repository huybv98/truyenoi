// Native modules that do not exist in Jest. Everything else runs for real.
require('react-native-gesture-handler/jestSetup')
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'))
// Jest has no layout: a FlashList is 400 x 900 and each of its items 100 x 100.
require('@shopify/flash-list/jestSetup')

jest.mock('expo-sqlite/kv-store', () => {
  const rows = new Map()
  return {
    __esModule: true,
    default: {
      getItemSync: (key) => rows.get(key) ?? null,
      setItemSync: (key, value) => void rows.set(key, value),
      removeItemSync: (key) => rows.delete(key),
    },
  }
})

// The phone's encrypted store.
jest.mock('expo-secure-store', () => {
  const rows = new Map()
  return {
    getItemAsync: jest.fn(async (key) => rows.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => void rows.set(key, value)),
    deleteItemAsync: jest.fn(async (key) => void rows.delete(key)),
  }
})

// No test reaches the network: tests/server.ts answers.
global.fetch = jest.fn(() => Promise.reject(new Error('no server in this test')))

// The build puts app.config.ts here; expo-linking makes the origin the server checks from it, expo-router reads its options.
const { scheme, version, plugins } = require('../app.config').default
const [, router] = plugins.find(([name]) => name === 'expo-router')
Object.assign(require('expo-constants').default, { executionEnvironment: 'bare', __rawManifest_TEST: { scheme, version, extra: { router } } })

// The phone's player: tests/listen/native-audio.ts behaves as the native code does.
jest.mock('expo-audio', () => require('./listen/native-audio').expoAudio)

// The phone's pictures: tests/me/native-pictures.ts.
jest.mock('expo-image-picker', () => require('./me/native-pictures').imagePicker)
jest.mock('expo-image-manipulator', () => require('./me/native-pictures').imageManipulator)
jest.mock('expo-file-system', () => require('./me/native-pictures').fileSystem)

// The phone's notifications: tests/push/native-notifications.ts.
jest.mock('expo-notifications', () => require('./push/native-notifications').expoNotifications)
jest.mock('expo-network', () => require('./push/native-notifications').expoNetwork)

// The phone's sign-in sheets and its digest: tests/auth/native-accounts.ts.
jest.mock('../node_modules/@react-native-google-signin/google-signin/lib/module/spec/NativeGoogleSignin', () => ({ NativeModule: require('./auth/native-accounts').googleNative }))
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('../node_modules/expo-apple-authentication/build/AppleAuthentication.types'),
  AppleAuthenticationButton: require('./auth/native-accounts').AppleButton,
  signInAsync: (given) => require('./auth/native-accounts').appleSheet(given),
}))
jest.mock('expo-crypto', () => {
  const { createHash, randomUUID } = require('node:crypto')
  return { randomUUID, CryptoDigestAlgorithm: { SHA256: 'SHA-256' }, digestStringAsync: async (_, text) => createHash('sha256').update(text).digest('hex') }
})
