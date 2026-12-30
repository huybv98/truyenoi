'use client'

import { UploadSimple } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { authorNameError } from '@truyenoi/api/author-name'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { storyDetailSchema, storySummarySchema } from '@truyenoi/api/schemas'
import { norm } from '@truyenoi/api/text'
import type { Genre, StoryAuthor, StoryInput, StorySummary } from '@truyenoi/api/types'
import { Chip } from '@/components/common/Chip'
import { Segmented } from '@/components/common/Segmented'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AuthorField } from './AuthorField'
import { compressImage } from './compress'
import { TagField } from './TagField'
import { errText, uploadFile } from './uploadFile'

const EMPTY: StoryInput = { title: '', type: 'text', translated: false, genres: [], status: 'ongoing', description: '', coverKey: null, adult: false }

// Stories with this title already. The check only warns, so when it fails the story is created without it.
async function sameTitle({ title, type }: StoryInput): Promise<StorySummary[]> {
  try { return await apiFetch(`/api/v1/author/same-title?${new URLSearchParams({ title, type })}`, z.array(storySummarySchema)) } catch { return [] }
}
const titleKey = (v: StoryInput) => `${v.type}|${norm(v.title)}`

// coverUrl is the stored cover's URL; the form keeps only its key.
// typeLocked: the story has chapters, whose bodies only fit the current type, so the server refuses a type change.
// author: what a new story starts from; an existing one carries its own in `initial`.
export function StoryForm({ genres, storyId, initial, coverUrl, imageRemaining, typeLocked = false, author }: { genres: Genre[]; storyId?: string; initial?: StoryInput; coverUrl?: string | null; imageRemaining: number; typeLocked?: boolean; author?: StoryAuthor }) {
  const router = useRouter()
  const toast = useToast()
  const [v, setV] = useState<StoryInput>(initial ?? { ...EMPTY, author })
  const [preview, setPreview] = useState<string | null>(coverUrl ?? null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  // Shown only while the form still holds the title and type it was found for.
  const [found, setFound] = useState<{ key: string; stories: StorySummary[] } | null>(null)
  const twins = found?.key === titleKey(v) ? found.stories : []
  // The preview is a blob URL we created, so we must release it when it is replaced or the form goes away.
  const blobRef = useRef<string | null>(null)
  useEffect(() => () => { if (blobRef.current) URL.revokeObjectURL(blobRef.current) }, [])
  const fileRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof StoryInput>(k: K, x: StoryInput[K]) => setV((s) => ({ ...s, [k]: x }))
  const toggle = (slug: string) => setV((s) => {
    if (s.genres.includes(slug)) return { ...s, genres: s.genres.filter((g) => g !== slug) }
    return s.genres.length >= 4 ? s : { ...s, genres: [...s.genres, slug] }
  })

  async function pickCover(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setErrors((e) => ({ ...e, cover: 'Chỉ nhận tệp ảnh' })); return }
    setErrors((e) => ({ ...e, cover: '' }))
    setUploading(true)
    try {
      const blob = await compressImage(file, 'cover')
      const key = await uploadFile('cover', blob, imageRemaining, storyId)
      set('coverKey', key)
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = URL.createObjectURL(blob)
      setPreview(blobRef.current)
    } catch (e) { setErrors((x) => ({ ...x, cover: errText(e) })) }
    setUploading(false)
  }

  async function submit() {
    if (uploading) return
    const f: Record<string, string> = {}
    if (!v.title.trim()) f.title = 'Nhập tên truyện'
    // An untouched author is neither checked nor sent: a name older than the length rule must not block other edits or be rewritten.
    const was = storyId ? initial?.author : undefined
    const author = was && v.author?.kind === was.kind && v.author.name === was.name ? undefined : v.author
    const authorErr = author && authorNameError(author)
    if (authorErr) f.author = authorErr
    if (v.genres.length < 1) f.genres = 'Chọn 1–4 thể loại'
    setErrors(f)
    if (Object.keys(f).length) return
    setBusy(true)
    if (!storyId && !twins.length) {
      const same = await sameTitle(v)
      if (same.length) { setFound({ key: titleKey(v), stories: same }); setBusy(false); return }
    }
    try {
      const d = await apiFetch(storyId ? `/api/v1/author/stories/${storyId}` : '/api/v1/author/stories', storyDetailSchema, { method: storyId ? 'PATCH' : 'POST', body: JSON.stringify({ ...v, author }) })
      toast('Đã lưu truyện')
      router.push(`/tac-gia/truyen/${d.id}`)
      router.refresh()
    } catch (e) {
      const fields = e instanceof ApiClientError ? e.fields : undefined
      setErrors(fields ?? { form: errText(e) })
      if (!fields) toast(TOAST_FAILED, 'error')
      setBusy(false)
    }
  }

  return (
    // Web: cover column on the left, fields fill the rest of the (full-width) workspace. App: one column, cover first.
    <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="grid gap-x-8 gap-y-2 pt-2 pb-6 md:grid-cols-[200px_minmax(0,1fr)] md:items-start">
      <div className="grid gap-2">
        <div className="flex items-end gap-3 md:flex-col md:items-stretch">
          <div className="relative w-[120px] md:w-full">
            {preview ? <Cover src={preview} className="w-full" /> : <div className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-bd bg-sf p-2 text-center text-body text-mu"><UploadSimple size={22} aria-hidden />Chưa có bìa<small className="text-2xs">Tỉ lệ 3:4, tối đa 2MB</small></div>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Chọn ảnh bìa" onChange={(e) => { void pickCover(e.target.files?.[0]); e.target.value = '' }} />
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><UploadSimple size={14} aria-hidden />{preview ? 'Đổi ảnh bìa' : 'Tải ảnh bìa'}</Button>
        </div>
        {errors.cover && <p role="alert" className="text-body text-destructive">{errors.cover}</p>}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="sf-t" className="mt-2 md:mt-0">Tên truyện</Label>
        <Input id="sf-t" value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="Nhập tên truyện" aria-invalid={!!errors.title} />
        {errors.title && <p role="alert" className="text-body text-destructive">{errors.title}</p>}

        <div className="mt-2"><AuthorField label="Tác giả" value={v.author ?? { kind: 'person', name: '' }} onChange={(x) => set('author', x)} error={errors.author} /></div>

        <div className="grid gap-x-4 gap-y-2 md:grid-cols-2">
          <div className="grid gap-2">
            <Label>Loại truyện</Label>
            <Segmented label="Loại truyện" value={v.type} onChange={(x) => set('type', x)} options={[{ value: 'text', label: 'Tiểu thuyết', disabled: typeLocked && v.type !== 'text' }, { value: 'comic', label: 'Truyện tranh', disabled: typeLocked && v.type !== 'comic' }]} />
            {typeLocked && !errors.type && <p className="text-body text-mu">Truyện đã có chương nên không đổi được loại truyện.</p>}
            {errors.type && <p role="alert" className="text-body text-destructive">{errors.type}</p>}
          </div>
          <div className="grid gap-2"><Label>Nguồn</Label><Segmented label="Nguồn" value={v.translated ? 'dich' : 'sang'} onChange={(x) => set('translated', x === 'dich')} options={[{ value: 'sang', label: 'Sáng tác' }, { value: 'dich', label: 'Truyện dịch' }]} /></div>
        </div>

        <Label className="mt-2">Thể loại <span className="font-normal text-mu">(tối đa 4)</span></Label>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => <Chip key={g.slug} data-testid="genre-chip" selected={v.genres.includes(g.slug)} onClick={() => toggle(g.slug)}>{g.name}</Chip>)}
        </div>
        {errors.genres && <p role="alert" className="text-body text-destructive">{errors.genres}</p>}

        <TagField value={v.tags ?? []} onChange={(x) => set('tags', x)} error={errors.tags} />

        <Label className="mt-2">Trạng thái</Label>
        <div className="max-w-xs"><Segmented label="Trạng thái" value={v.status} onChange={(x) => set('status', x)} options={[{ value: 'ongoing', label: 'Đang ra' }, { value: 'completed', label: 'Hoàn thành' }]} /></div>

        <div className="mt-2 flex items-center gap-2.5">
          <Checkbox id="sf-adult" checked={v.adult ?? false} onCheckedChange={(x) => set('adult', x === true)} />
          {/* The label is the 44px touch target; the box alone is too small to tap. */}
          <Label htmlFor="sf-adult" className="min-h-11 flex-1 cursor-pointer md:min-h-9 md:pointer-coarse:min-h-11">Truyện có nội dung 18+</Label>
        </div>

        <Label htmlFor="sf-d" className="mt-2">Giới thiệu</Label>
        <Textarea id="sf-d" rows={5} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="Vài dòng giới thiệu nội dung truyện" />
        {errors.form && <p role="alert" className="text-body text-destructive">{errors.form}</p>}

        {twins.length > 0 && (
          <div role="alert" className="mt-2 rounded-xl border border-line bg-sf2 p-3 text-body">
            <p>Đã có truyện cùng tên. Bạn vẫn tạo được nếu đây là bản khác.</p>
            <ul>
              {twins.map((s) => (
                <li key={s.id}>
                  <Link href={`/truyen/${s.slug}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11">{`${s.title} · ${s.author.name}`}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button asChild variant="outline"><Link href={storyId ? `/tac-gia/truyen/${storyId}` : '/tac-gia'}>Hủy</Link></Button>
          <Button type="submit" disabled={busy || uploading}>{storyId ? 'Lưu thay đổi' : twins.length ? 'Vẫn tạo' : 'Tạo truyện'}</Button>
        </div>
      </div>
    </form>
  )
}
