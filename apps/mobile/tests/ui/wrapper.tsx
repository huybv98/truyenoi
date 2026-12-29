import { screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { StyleSheet, type ViewStyle } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ToastProvider } from '@/ui/Toast'

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, right: 0, bottom: 24, left: 0 } }

/** The providers of app/_layout.tsx, without the router. */
export function Wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider><ToastProvider>{children}</ToastProvider></ThemeProvider>
    </SafeAreaProvider>
  )
}

type TestInstance = ReturnType<typeof screen.getByText>

/** The reason why nothing was sent, where the person looks: in the sheet's footer, clear of the button, never in the part that scrolls. */
export function expectAboveButton(text: string): void {
  const reason = screen.getByText(text)
  expect(screen.getByTestId('sheet-scroll')).not.toContainElement(reason)
  // Text paints 8 beyond its box, and must not take taps from the button.
  expect((StyleSheet.flatten(reason.parent?.props.style as ViewStyle) ?? {}).gap).toBeGreaterThanOrEqual(8)
}

/** The Modal (a window of its own on the phone) an element is drawn in. */
export function modalOf(element: TestInstance): TestInstance | null {
  for (let node: TestInstance | null = element; node; node = node.parent) if (node.type === 'Modal') return node
  return null
}
