const preset = require('jest-expo/jest-preset')

const [packages, ...ignored] = preset.transformIgnorePatterns

module.exports = {
  preset: 'jest-expo',
  // The first test of a file that opens the app loads all of it: a few seconds of a free core, several times that on a busy machine.
  // The two files that walk through many minutes of listening or reading set a longer time themselves.
  testTimeout: 30_000,
  // `pnpm test` at the root runs the web's tests at the same time: leave them some cores.
  maxWorkers: '50%',
  // Loads Reanimated's and Worklets' JavaScript versions; their native ones cannot start in Jest.
  resolver: 'react-native-reanimated/jest/resolver.js',
  setupFiles: ['./tests/setup.js'],
  // Icons are imported as source files, which Jest does not compile inside node_modules; this is the compiled copy.
  moduleNameMapper: { '^phosphor-react-native/src/icons/(.*)$': '<rootDir>/node_modules/phosphor-react-native/lib/commonjs/icons/$1' },
  // Better Auth, what it is made of, and FlashList are published as ES modules only.
  transform: { '\\.mjs$': preset.transform['\\.[jt]sx?$'] },
  transformIgnorePatterns: [packages.replace('(?!(', '(?!(better-auth|@better-auth|@better-fetch|nanostores|defu|@shopify/flash-list|'), ...ignored],
}
