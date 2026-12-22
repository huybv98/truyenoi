'use client'

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'

// The layout counts unread notifications on the server; this holds the number so the notifications screen can
// lower it the moment a row is read, without waiting for the layout to render again.
const UnreadContext = createContext<{ count: number; setCount: Dispatch<SetStateAction<number>> }>({ count: 0, setCount: () => {} })

export function UnreadProvider({ count: initial, children }: { count: number; children: ReactNode }) {
  const [count, setCount] = useState(initial)
  // router.refresh() renders the layout again with a fresh count; adopt it.
  const [src, setSrc] = useState(initial)
  if (src !== initial) { setSrc(initial); setCount(initial) }
  return <UnreadContext value={{ count, setCount }}>{children}</UnreadContext>
}

export const useUnread = () => useContext(UnreadContext)
