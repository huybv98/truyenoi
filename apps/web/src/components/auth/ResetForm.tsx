'use client'

import Link from 'next/link'
import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { authErrorText } from '@truyenoi/api/auth-errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const linkCls = 'inline-flex min-h-11 items-center text-sm font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ring'

// token and error come from the URL Better Auth redirects to after checking the mailed link (?token= or ?error=INVALID_TOKEN).
export function ResetForm({ token, error }: { token: string | null; error: string | null }) {
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  if (error || !token) {
    return (
      <div className="mt-5 space-y-2">
        <p role="alert" className="text-sm text-destructive">Liên kết đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.</p>
        <Link href="/quen-mat-khau" className={linkCls}>Gửi lại liên kết</Link>
      </div>
    )
  }
  if (done) {
    return (
      <div className="mt-5 space-y-2">
        <p role="status" className="text-sm">Đã đặt lại mật khẩu.</p>
        <Link href="/dang-nhap" className={linkCls}>Đăng nhập</Link>
      </div>
    )
  }
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const newPassword = String(new FormData(e.currentTarget).get('password') ?? '')
        if (!newPassword) { setMessage('Vui lòng nhập mật khẩu mới.'); return }
        setBusy(true)
        const { error: err } = await authClient.resetPassword({ newPassword, token })
        setBusy(false)
        if (err) setMessage(authErrorText(err))
        else setDone(true)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="password">Mật khẩu mới</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" placeholder="Ít nhất 8 ký tự" />
      </div>
      {/* Always mounted (empty first) so screen readers announce the text when it is filled in. */}
      <p role="alert" className="text-sm text-destructive">{message}</p>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>Đặt lại mật khẩu</Button>
    </form>
  )
}
