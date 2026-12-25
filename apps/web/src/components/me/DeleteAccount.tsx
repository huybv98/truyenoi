'use client'

import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { sameEmail } from '@truyenoi/api/account'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { signOut } from '@/app/(site)/auth-actions'
import { errText } from '@/components/author/uploadFile'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient, goTo } from '@/lib/auth-client'

// Deleting an account cannot be undone, so its email must be typed; the server compares it again. backend: as in SignOutButton.
export function DeleteAccount({ email, stories, isAdmin, backend }: { email: string; stories: number; isAdmin: boolean; backend: boolean }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [fieldErr, setFieldErr] = useState('')
  const [err, setErr] = useState('')
  const matches = sameEmail(typed, email)

  function toggle(next: boolean) {
    if (busy) return
    setOpen(next); setTyped(''); setFieldErr(''); setErr('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !matches) return
    setBusy(true); setFieldErr(''); setErr('')
    try {
      await apiFetch('/api/v1/me', z.undefined(), { method: 'DELETE', body: JSON.stringify({ confirmEmail: typed }) })
    } catch (x) {
      if (x instanceof ApiClientError && x.fields?.confirmEmail) setFieldErr(x.fields.confirmEmail)
      else setErr(errText(x))
      setBusy(false)
      return
    }
    // Stays busy until the page is left. The sessions are gone already; signing out only clears this browser's cookies.
    if (!backend) return signOut()
    await authClient.signOut().catch(() => {})
    goTo('/dang-nhap')
  }

  return (
    <section aria-labelledby="delete-account-title" className="mt-6 grid justify-items-start gap-3 rounded-2xl border border-line bg-sf p-4 shadow-3">
      <h2 id="delete-account-title" className="text-base font-bold">Xóa tài khoản</h2>
      {isAdmin ? (
        <p className="text-body text-mu">Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.</p>
      ) : (
        <>
          <p className="text-body text-mu">Xóa hẳn tài khoản cùng dữ liệu của bạn. Việc này không hoàn tác được.</p>
          <Button variant="destructive" onClick={() => toggle(true)}>Xóa tài khoản</Button>
          <Dialog open={open} onOpenChange={toggle}>
            <DialogContent showCloseButton={false}>
              <form onSubmit={submit} noValidate className="grid gap-4">
                <DialogHeader>
                  <DialogTitle>Xóa tài khoản?</DialogTitle>
                  <DialogDescription>
                    Hồ sơ, tiến độ đọc, truyện theo dõi, bình luận (kèm các trả lời bên dưới) và đánh giá của bạn bị xóa hẳn, không khôi phục được.
                  </DialogDescription>
                </DialogHeader>
                {stories > 0 && <p className="text-body font-bold text-destructive">{stories} truyện của bạn cùng mọi chương sẽ bị xóa</p>}
                <div className="grid gap-1.5">
                  <Label htmlFor="delete-account-email" className="block leading-normal">Gõ email <span className="break-all">{email}</span> để xác nhận</Label>
                  <Input
                    id="delete-account-email" value={typed} disabled={busy} inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
                    onChange={(e) => setTyped(e.target.value)} aria-invalid={!!fieldErr} aria-describedby={fieldErr ? 'delete-account-email-err' : undefined}
                  />
                  {fieldErr && <p id="delete-account-email-err" role="alert" className="text-body text-destructive">{fieldErr}</p>}
                </div>
                {err && <p role="alert" className="text-body text-destructive">{err}</p>}
                <DialogFooter>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => toggle(false)}>Hủy</Button>
                  <Button type="submit" variant="destructive" disabled={busy || !matches}>Xóa vĩnh viễn</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  )
}
