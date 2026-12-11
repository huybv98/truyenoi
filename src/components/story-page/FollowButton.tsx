'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Guests get a real GET form to the login page so the button works before hydration;
// the logged-in button is disabled until hydrated, so an early click is not silently lost.
export function FollowButton({ loggedIn, loginNext, onToggle, following, label, className, children }: {
  loggedIn: boolean; loginNext: string; onToggle: () => void; following: boolean; label?: string; className?: string; children: ReactNode
}) {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false)
  const button = (
    <button type={loggedIn ? 'button' : 'submit'} aria-label={label} aria-pressed={following} onClick={loggedIn ? onToggle : undefined} disabled={loggedIn && !hydrated} className={loggedIn ? cn(className, 'disabled:opacity-60') : className}>
      {children}
    </button>
  )
  if (loggedIn) return button
  return (
    <form method="GET" action="/dang-nhap" onSubmit={(e) => { e.preventDefault(); onToggle() }} className="contents">
      <input type="hidden" name="next" value={loginNext} />
      {button}
    </form>
  )
}
