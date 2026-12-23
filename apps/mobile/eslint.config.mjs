import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  // Metro reads its config as CommonJS.
  { files: ['metro.config.js'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  globalIgnores(['android/**', 'ios/**', 'dist/**', '.expo/**', 'expo-env.d.ts']),
])
