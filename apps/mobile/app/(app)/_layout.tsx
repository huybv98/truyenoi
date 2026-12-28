import { Stack } from 'expo-router'
import { ListenProvider } from '@/listen/ListenProvider'
import { MiniPlayer } from '@/listen/MiniPlayer'
import { RoomProvider, Screen } from '@/listen/room'
import { usePushOpen } from '@/push/use-push-open'
import { useReducedMotion } from '@/ui/use-reduced-motion'

export { ErrorScreen as ErrorBoundary } from '@/ui/ErrorScreen'

/** Everything that needs a signed-in person. It is unmounted when their session ends, so nothing in it can outlive them. */
export default function AppLayout() {
  usePushOpen()
  return (
    <ListenProvider>
      <RoomProvider>
        <Stack screenOptions={{ headerShown: false, animation: useReducedMotion() ? 'none' : 'default' }} screenLayout={({ children }) => <Screen>{children}</Screen>} />
        <MiniPlayer />
      </RoomProvider>
    </ListenProvider>
  )
}
