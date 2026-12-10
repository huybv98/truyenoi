'use client'

import type { ReactNode } from 'react'

// Guests get a real GET form to the login page so the button works before hydration;
// once hydrated, onSubmit takes over with a client-side push.
export function FollowButton({ loggedIn, loginNext, onToggle, following, label, className, children }: {
  loggedIn: boolean; loginNext: string; onToggle: () => void; following: boolean; label?: string; className?: string; children: ReactNode
}) {
  const button = (
    <button type={loggedIn ? 'button' : 'submit'} aria-label={label} aria-pressed={following} onClick={loggedIn ? onToggle : undefined} className={className}>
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
