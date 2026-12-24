module.exports = {
  preset: 'jest-expo',
  // Loads Reanimated's and Worklets' JavaScript versions; their native ones cannot start in Jest.
  resolver: 'react-native-reanimated/jest/resolver.js',
  setupFiles: ['./tests/setup.js'],
  // Icons are imported as source files, which Jest does not compile inside node_modules; this is the compiled copy.
  moduleNameMapper: { '^phosphor-react-native/src/icons/(.*)$': '<rootDir>/node_modules/phosphor-react-native/lib/commonjs/icons/$1' },
}
