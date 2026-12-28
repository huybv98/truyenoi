import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

const COLOUR = String.raw`/#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(rgb|hsl)a?\(/i`
const colourMessage = 'Màu lấy từ useTheme(); mã màu chỉ viết trong src/theme/tokens.ts.'

export default defineConfig([
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  // Metro and Jest read these as CommonJS.
  { files: ['metro.config.js', 'jest.config.js', 'tests/setup.js'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  {
    files: ['app/**', 'src/**'],
    ignores: ['src/ui/Text.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { paths: [
        { name: 'react-native', importNames: ['Text'], message: 'Dùng Text của @/ui/Text: đúng phông, màu và giới hạn phóng chữ.' },
        { name: 'react-native-reanimated', importNames: ['useReducedMotion'], message: 'Dùng useReducedMotion của @/ui/use-reduced-motion: hook của Reanimated chỉ đọc một lần lúc mở app.' },
        // The index file pulls in all 1,500 icons: 10 MB of bytecode instead of 3.9 MB, and minutes more to bundle.
        { name: 'phosphor-react-native', allowTypeImports: true, message: "Nhập từng icon: import { XIcon } from 'phosphor-react-native/src/icons/X'." },
      ] }],
    },
  },
  {
    files: ['app/**', 'src/**'],
    ignores: ['src/theme/tokens.ts'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: `Literal[value=${COLOUR}]`, message: colourMessage },
        { selector: `TemplateElement[value.raw=${COLOUR}]`, message: colourMessage },
      ],
    },
  },
  globalIgnores(['android/**', 'ios/**', 'dist/**', '.expo/**', 'expo-env.d.ts']),
])
