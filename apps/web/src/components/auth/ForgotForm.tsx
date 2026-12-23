'use client'

import Link from 'next/link'
import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { authErrorText } from '@truyenoi/api/auth-errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// backend: Better Auth mails a link to /dat-lai-mat-khau (without redirectTo the link's callback is empty and the token fails).
// The confirmation never says whether the email has an account. Mock: no mail, only the confirmation.
export function ForgotForm({ backend }: { backend: boolean }) {
  const [sent, setSent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const email = String(new FormData(e.currentTarget).get('email') ?? '').trim()
        setError(null)
        if (backend) {
          setBusy(true)
          const { error: err } = await authClient.requestPasswordReset({ email, redirectTo: '/dat-lai-mat-khau' })
          setBusy(false)
          if (err) { setSent(null); setError(authErrorText(err)); return }
        }
        setSent(email)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="ban@email.com" />
      </div>
      {/* Always mounted (empty first) so screen readers announce the text when it is filled in. */}
      <p role="status" className="text-sm">{sent && `Nếu ${sent} đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu.`}</p>
      <p role="alert" className="text-sm text-destructive [&:empty]:hidden">{error}</p>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>Gửi liên kết</Button>
      <p className="text-center">
        <Link href="/dang-nhap" className="inline-flex min-h-11 items-center text-sm text-ac focus-visible:outline-2 focus-visible:outline-ring">Quay lại đăng nhập</Link>
      </p>
    </form>
  )
}
