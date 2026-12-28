import { Stack } from 'expo-router'
import { useReducedMotion } from '@/ui/use-reduced-motion'

// The screen a guest starts on, and the one a link to any other screen falls back to.
export const unstable_settings = { anchor: 'dang-nhap' }

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: useReducedMotion() ? 'none' : 'default' }} />
}
