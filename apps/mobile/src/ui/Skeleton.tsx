import type { StyleProp, ViewStyle } from 'react-native'
import Animated from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { useReducedMotion } from './use-reduced-motion'

/** Decorative placeholder: the loading screen around it carries the label. Size and radius come from `style`. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  return <Animated.View aria-hidden style={[{ backgroundColor: c.sf2, borderRadius: RADIUS.sm }, !reduced && pulse, style]} />
}

const pulse = {
  animationName: { to: { opacity: 0.5 } },
  animationDuration: 625,
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
} as const
