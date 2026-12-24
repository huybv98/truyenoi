import 'react-native-svg'

// Icons are imported one by one from phosphor-react-native/src/icons (see eslint.config.mjs). That is source code, so it
// is type checked here, and it passes a className that react-native-svg does not declare.
declare module 'react-native-svg' {
  interface SvgProps { className?: string }
}
