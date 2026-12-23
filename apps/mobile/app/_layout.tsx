import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { StatusBar, useColorScheme } from 'react-native'

export default function RootLayout() {
  const dark = useColorScheme() === 'dark'
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  )
}
