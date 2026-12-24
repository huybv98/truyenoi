import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationTheme } from 'expo-router'
import { StatusBar } from 'react-native'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'
import { ToastProvider } from '@/ui/Toast'

export default function RootLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Screens />
      </ToastProvider>
    </ThemeProvider>
  )
}

function Screens() {
  const { c, dark } = useTheme()
  const base = dark ? DarkTheme : DefaultTheme
  return (
    <NavigationTheme value={{ ...base, colors: { primary: c.ac, background: c.bg, card: c.sf, text: c.fg, border: c.bd, notification: c.destructive } }}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Stack screenOptions={{ headerShown: false }} />
    </NavigationTheme>
  )
}
