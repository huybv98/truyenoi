'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Mock: no mail is sent, only the confirmation message is shown.
export function ForgotForm() {
  const [sent, setSent] = useState<string | null>(null)
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const email = String(new FormData(e.currentTarget).get('email') ?? '').trim()
        setSent(email)
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="ban@email.com" className="h-11" />
      </div>
      {/* Always mounted (empty first) so screen readers announce the text when it is filled in. */}
      <p role="status" className="text-sm">{sent && `Nếu ${sent} đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu.`}</p>
      <Button type="submit" className="h-11 w-full">Gửi liên kết</Button>
      <p className="text-center">
        <Link href="/dang-nhap" className="inline-flex min-h-11 items-center text-sm text-ac focus-visible:outline-2 focus-visible:outline-ring">Quay lại đăng nhập</Link>
      </p>
    </form>
  )
}
