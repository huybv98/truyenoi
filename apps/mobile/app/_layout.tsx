import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationTheme } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { StatusBar } from 'react-native'
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- only here it matters what Reanimated read at the start.
import { ReducedMotionConfig, ReduceMotion, useReducedMotion as useReducedAtStart } from 'react-native-reanimated'
import { SessionProvider, useSession } from '@/api/session'
import { usePushSync } from '@/push/register'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'
// Also for their sign-out: Google's account, the person's pictures and settings of the reader go from the phone, also when nothing used them since the start.
import '@/auth/phone-accounts'
import { deleteChosenPictures } from '@/me/pictures'
import '@/reader/use-reader-settings'
import { ErrorScreen, RootError } from '@/ui/ErrorScreen'
import { ToastProvider } from '@/ui/Toast'
import { useReducedMotion } from '@/ui/use-reduced-motion'

void SplashScreen.preventAutoHideAsync()

// Around every screen of the app, each by itself: what is around a broken one, and the sound, go on. A layout is not a screen
// and has a boundary of its own. All of them take the splash screen away.
export const unstable_settings = { screenErrorBoundary: ErrorScreen }
export { RootError as ErrorBoundary }

export default function RootLayout() {
  return (
    <ThemeProvider>
      {/* Outside the session, which mounts everything in it anew when the person changes: a toast stays its full time. */}
      <ToastProvider>
        <SessionProvider>
          <Screens />
        </SessionProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

function Screens() {
  const { c, dark } = useTheme()
  const { status, refresh } = useSession()
  const reduced = useReducedMotion()
  const reducedAtStart = useReducedAtStart()
  usePushSync()
  useEffect(() => {
    if (status === 'loading') return
    SplashScreen.hide()
    // After the first screen, which must not wait for it. No form with a chosen picture is open when the status changes.
    deleteChosenPictures()
  }, [status])

  // Still behind the splash screen.
  if (status === 'loading') return null
  const base = dark ? DarkTheme : DefaultTheme
  return (
    <NavigationTheme value={{ ...base, colors: { primary: c.ac, background: c.bg, card: c.sf, text: c.fg, border: c.bd, notification: c.destructive } }}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {/* For withTiming and the toasts: by itself Reanimated keeps to what the phone said when the app started. */}
      {reduced !== reducedAtStart && <ReducedMotionConfig mode={reduced ? ReduceMotion.Always : ReduceMotion.Never} />}
      {status === 'offline' ? (
        <ErrorScreen retry={refresh} />
      ) : (
        // The router leaves a route that is not listed here open to guests, so no screen stands in app/ itself (tests/routes.test.tsx).
        <Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'default' }}>
          <Stack.Protected guard={status === 'in'}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'out'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      )}
    </NavigationTheme>
  )
}
