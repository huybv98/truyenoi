'use client'

import { SignOut } from '@phosphor-icons/react'
import { useState } from 'react'
import { signOut } from '@/app/(site)/auth-actions'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { authClient, goTo } from '@/lib/auth-client'

const ITEM = 'flex min-h-12 w-full items-center gap-3 px-4 text-left text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac'

// backend: Better Auth clears its cookie through /api/auth/sign-out, then a full load opens the login page (the login wall keeps guests out of every other page).
// Mock: the server action deletes the role cookie.
export function SignOutButton({ backend }: { backend: boolean }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const label = <><SignOut size={20} aria-hidden />Đăng xuất</>
  if (!backend) {
    return <form action={signOut}><button type="submit" className={ITEM}>{label}</button></form>
  }
  return (
    <button
      type="button"
      disabled={busy}
      className={ITEM}
      onClick={async () => {
        setBusy(true)
        const { error } = await authClient.signOut()
        if (!error) return goTo('/dang-nhap')
        setBusy(false)
        toast(TOAST_FAILED, 'error')
      }}
    >
      {label}
    </button>
  )
}
