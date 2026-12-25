import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/** Whether TalkBack or VoiceOver is on. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const spoken = AccessibilityInfo.addEventListener('screenReaderChanged', setOn)
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn)
    return () => spoken.remove()
  }, [])
  return on
}
