'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { copyrightClaimSchema } from '@truyenoi/api/schemas'
import { CLAIM_MAX, claimErrors } from '@truyenoi/api/copyright-claim'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p id={`${id}-err`} className="text-body text-destructive">{error}</p>}
    </div>
  )
}

const EMPTY = { name: '', email: '', description: '', evidenceUrl: '' }

// A small link at the end of the story's info tab; the form stays in a dialog so the reader stays on the story page.
// Claims need an account (the API answers 401), so a guest is sent to sign in before filling anything in.
export function CopyrightClaimDialog({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(pathname)}`)
  const [open, setOpen] = useState(false)
  const [v, setV] = useState(EMPTY)
  const [confirm, setConfirm] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const start = () => {
    if (!signedIn) return login()
    setV(EMPTY); setConfirm(false); setFields({}); setErr(''); setSent(false); setOpen(true)
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    const input = { ...v, confirm }
    const found = claimErrors(input)
    setFields(found); setErr('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await apiFetch(`/api/v1/stories/${encodeURIComponent(slug)}/copyright-claims`, copyrightClaimSchema, { method: 'POST', body: JSON.stringify(input) })
      setSent(true)
    } catch (x) {
      if (x instanceof ApiClientError && x.status === 401) login()
      else if (x instanceof ApiClientError && x.fields) setFields(x.fields)
      else setErr(x instanceof Error ? x.message : 'Có lỗi xảy ra')
    } finally { setBusy(false) }
  }
  const a11y = (key: string) => ({ id: `cc-${key}`, 'aria-invalid': !!fields[key], 'aria-describedby': fields[key] ? `cc-${key}-err` : undefined })
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [key]: e.target.value }))

  return (
    <>
      <Button variant="link" size="sm" className="px-0 text-mu" onClick={start}>Báo vi phạm bản quyền</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Báo vi phạm bản quyền</DialogTitle>
            <DialogDescription>Quản trị viên xem xét và gỡ truyện nếu đúng là đăng lại khi chưa được phép.</DialogDescription>
          </DialogHeader>
          {sent ? (
            <>
              <p role="status" className="text-sm">Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.</p>
              <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Đóng</Button></DialogFooter>
            </>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-3.5">
              <Field id="cc-name" label="Họ tên" error={fields.name}><Input {...a11y('name')} value={v.name} maxLength={CLAIM_MAX.name} autoComplete="name" onChange={set('name')} /></Field>
              <Field id="cc-email" label="Email liên hệ" error={fields.email}>
                <Input {...a11y('email')} type="email" inputMode="email" autoComplete="email" value={v.email} maxLength={CLAIM_MAX.email} onChange={set('email')} />
              </Field>
              <Field id="cc-description" label="Mô tả vi phạm" error={fields.description}>
                <Textarea {...a11y('description')} value={v.description} maxLength={CLAIM_MAX.description} placeholder="Tác phẩm gốc của bạn là gì, đăng ở đâu, từ khi nào" onChange={set('description')} />
              </Field>
              <Field id="cc-evidenceUrl" label="Link bằng chứng (không bắt buộc)" error={fields.evidenceUrl}>
                <Input {...a11y('evidenceUrl')} type="url" inputMode="url" value={v.evidenceUrl} maxLength={CLAIM_MAX.evidenceUrl} placeholder="https://" onChange={set('evidenceUrl')} />
              </Field>
              <div className="grid gap-1.5">
                <div className="flex min-h-11 items-center gap-2.5">
                  <Checkbox {...a11y('confirm')} checked={confirm} onCheckedChange={(c) => setConfirm(c === true)} />
                  <Label htmlFor="cc-confirm" className="min-h-11">Tôi là chủ sở hữu hoặc được ủy quyền</Label>
                </div>
                {fields.confirm && <p id="cc-confirm-err" className="text-body text-destructive">{fields.confirm}</p>}
              </div>
              {err && <p role="alert" className="text-body text-destructive">{err}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
                <Button type="submit" disabled={busy}>Gửi khiếu nại</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
