import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig([
  ...tseslint.configs.recommended,
  // The mobile app imports this package too, so it stays free of React, Next and the web's own code.
  {
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '^((react|next)([-/]|$)|@/)', message: 'packages/api dùng chung cho web và app: không import React, Next hay code của web.' }] }],
    },
  },
])
