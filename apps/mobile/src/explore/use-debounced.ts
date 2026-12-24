import { useEffect, useState } from 'react'

/** `value` as it was when it last stood still for `ms`. Nothing is left waiting after the screen is gone. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}
