// Native modules that do not exist in Jest. Everything else runs for real.
require('react-native-gesture-handler/jestSetup')
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'))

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
