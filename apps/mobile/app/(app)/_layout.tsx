import { Stack } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'

/** Everything that needs a signed-in person. It is unmounted when their session ends, so nothing in it can outlive them. */
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: useReducedMotion() ? 'none' : 'default' }} />
}
