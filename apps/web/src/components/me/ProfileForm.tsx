'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { NAME_MAX, nameError } from '@truyenoi/api/account'
import { authorNameError } from '@truyenoi/api/author-name'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { meSchema } from '@truyenoi/api/schemas'
import type { ProfileInput, StoryAuthor } from '@truyenoi/api/types'
import { AuthorField } from '@/components/author/AuthorField'
import { compressImage } from '@/components/author/compress'
import { errText, uploadFile } from '@/components/author/uploadFile'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Display name and avatar. A new picture is cut to its centre square and made 256px WebP here, uploaded, then saved with the
// name in one PATCH; the server checks type, size and dimensions again. Avatars are on no quota, so no room check is needed.
// savedAuthor: the default author of new stories; undefined for an account that cannot post, which gets no such field.
export function ProfileForm({ name: initialName, avatarUrl: initialUrl, author: savedAuthor }: { name: string; avatarUrl: string | null; author?: StoryAuthor | null }) {
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [author, setAuthor] = useState<StoryAuthor>(savedAuthor ?? { kind: 'person', name: '' })
  const [url, setUrl] = useState(initialUrl)
  const [file, setFile] = useState<File | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(input: ProfileInput, done: string) {
    setBusy(true); setErr(''); setFields({}); setSaved('')
    try {
      const me = await apiFetch('/api/v1/me', meSchema, { method: 'PATCH', body: JSON.stringify(input) })
      setName(me.name); setUrl(me.avatarUrl); setFile(null); setSaved(done)
      // The header and the Tôi screen read the session on the server.
      router.refresh()
    } catch (e) {
      if (e instanceof ApiClientError && e.fields) setFields(e.fields)
      else setErr(errText(e))
    } finally { setBusy(false) }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    const nameErr = nameError(trimmed)
    const newAuthor = savedAuthor === undefined ? undefined : author.name.trim() ? author : null
    const authorErr = newAuthor && authorNameError(newAuthor)
    if (nameErr || authorErr) { setFields({ ...(nameErr && { name: nameErr }), ...(authorErr && { author: authorErr }) }); return }
    let avatarKey: string | undefined
    if (file) {
      setBusy(true)
      try { avatarKey = await uploadFile('avatar', await compressImage(file, 'avatar'), Number.POSITIVE_INFINITY) } catch (x) { setErr(errText(x)); setBusy(false); return }
    }
    await save({ name: trimmed, ...(avatarKey && { avatarKey }), author: newAuthor }, 'Đã lưu hồ sơ.')
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3.5 grid gap-4 rounded-2xl border border-line bg-sf p-4 shadow-3">
      <div className="flex items-center gap-3.5">
        <UserAvatar name={name || '?'} url={url} className="size-16 text-xl" />
        <div className="grid gap-1.5">
          <Label htmlFor="avatar-file">Ảnh đại diện</Label>
          <Input id="avatar-file" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-describedby="avatar-hint" />
          <p id="avatar-hint" className="text-xs text-mu">Ảnh được cắt vuông ở giữa, thu về 256×256.</p>
          {fields.avatarKey && <p className="text-body text-destructive">{fields.avatarKey}</p>}
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-name">Tên hiển thị</Label>
        <Input id="profile-name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} aria-invalid={!!fields.name} aria-describedby={fields.name ? 'profile-name-err' : undefined} />
        {fields.name && <p id="profile-name-err" className="text-body text-destructive">{fields.name}</p>}
      </div>
      {savedAuthor !== undefined && (
        <AuthorField label="Loại bút danh" nameLabel="Bút danh" value={author} onChange={setAuthor} error={fields.author}
          hint="Tự điền vào ô Tác giả khi bạn tạo truyện mới. Để trống thì dùng tên hiển thị. Truyện đã tạo không đổi theo." />
      )}
      {err && <p role="alert" className="text-body text-destructive">{err}</p>}
      {saved && <p role="status" className="text-body text-ac">{saved}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>Lưu</Button>
        {url && <Button type="button" variant="outline" disabled={busy} onClick={() => void save({ avatarKey: null }, 'Đã gỡ ảnh đại diện.')}>Gỡ ảnh</Button>}
      </div>
    </form>
  )
}
