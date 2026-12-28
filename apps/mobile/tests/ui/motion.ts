import { act } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import '@/ui/use-reduced-motion'

// The app listens from its start on, before a test can clear what the mocks have heard.
const [, tell] = (jest.mocked(AccessibilityInfo.addEventListener).mock.calls as unknown as [string, (on: boolean) => void][])
  .find(([event]) => event === 'reduceMotionChanged')!

/** The person switches "less motion" on or off while the app is open. */
export const reduceMotion = (on: boolean) => act(async () => tell(on))
afterEach(() => reduceMotion(false))
