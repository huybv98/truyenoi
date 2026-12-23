'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { authorApplicationSchema } from '@truyenoi/api/schemas'
import type { AuthorApplication } from '@truyenoi/api/types'
import { applicationErrors, reapplyAt, vnDateTime } from '@truyenoi/api/author-application'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const CARD = 'rounded-2xl border border-line bg-sf p-4 shadow-3'

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p id={`${id}-err`} className="text-body text-destructive">{error}</p>}
    </div>
  )
}

// now comes from the server render, so the "apply again from" check matches between server and client.
export function AuthorApplicationForm({ initial, now }: { initial: AuthorApplication | null; now: string }) {
  const [app, setApp] = useState(initial)
  const [penName, setPenName] = useState('')
  const [intro, setIntro] = useState('')
  const [sampleUrl, setSampleUrl] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (app?.status === 'pending') {
    return (
      <div className={CARD}>
        <h2 className="text-base font-bold">Đang chờ duyệt</h2>
        <p className="mt-1 text-sm text-mu">Đơn với bút danh “{app.penName}” gửi lúc {vnDateTime(app.createdAt)}. Kết quả sẽ có trong Thông báo.</p>
      </div>
    )
  }
  const retry = app?.status === 'rejected' && app.decidedAt ? reapplyAt(app.decidedAt) : null
  const waiting = retry !== null && Date.parse(now) < Date.parse(retry)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const input = { penName, intro, sampleUrl }
    const found = applicationErrors(input)
    setFields(found); setErr('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      setApp(await apiFetch('/api/v1/me/author-application', authorApplicationSchema, { method: 'POST', body: JSON.stringify(input) }))
    } catch (x) {
      if (x instanceof ApiClientError && x.fields) setFields(x.fields)
      else setErr(x instanceof Error ? x.message : 'Có lỗi xảy ra')
    } finally { setBusy(false) }
  }
  const a11y = (id: string) => ({ id, 'aria-invalid': !!fields[id], 'aria-describedby': fields[id] ? `${id}-err` : undefined })

  return (
    <div className="grid gap-4">
      {app?.status === 'rejected' && (
        <div className={CARD}>
          <p className="text-sm font-semibold">Đơn trước bị từ chối: {app.note}</p>
          {waiting && retry && <p className="mt-1 text-sm text-mu">Bạn có thể gửi lại từ {vnDateTime(retry)}.</p>}
        </div>
      )}
      {!waiting && (
        <form onSubmit={submit} noValidate className={`grid gap-3.5 ${CARD}`}>
          <Field id="penName" label="Bút danh" error={fields.penName}><Input {...a11y('penName')} value={penName} maxLength={50} onChange={(e) => setPenName(e.target.value)} /></Field>
          <Field id="intro" label="Giới thiệu ngắn" error={fields.intro}>
            <Textarea {...a11y('intro')} value={intro} maxLength={1000} placeholder="Bạn viết thể loại gì, đã viết bao lâu" onChange={(e) => setIntro(e.target.value)} />
          </Field>
          <Field id="sampleUrl" label="Link tác phẩm mẫu (không bắt buộc)" error={fields.sampleUrl}>
            <Input {...a11y('sampleUrl')} type="url" inputMode="url" value={sampleUrl} maxLength={500} placeholder="https://" onChange={(e) => setSampleUrl(e.target.value)} />
          </Field>
          {err && <p role="alert" className="text-body text-destructive">{err}</p>}
          <Button type="submit" disabled={busy} className="justify-self-start max-md:w-full">Gửi đơn</Button>
        </form>
      )}
    </div>
  )
}
