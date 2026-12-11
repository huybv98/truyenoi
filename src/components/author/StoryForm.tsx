'use client'

import { UploadSimple } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ApiClientError, apiFetch } from '@/lib/api/client'
import { storyDetailSchema } from '@/lib/api/schemas'
import type { Genre, StoryInput } from '@/lib/api/types'
import { Chip } from '@/components/common/Chip'
import { Segmented } from '@/components/common/Segmented'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { errText, uploadFile } from './uploadFile'

const EMPTY: StoryInput = { title: '', type: 'text', translated: false, genres: [], status: 'ongoing', description: '', coverKey: null }
const FIELD = 'h-11 md:h-8 md:pointer-coarse:h-11'

export function StoryForm({ genres, storyId, initial, imageRemaining }: { genres: Genre[]; storyId?: string; initial?: StoryInput; imageRemaining: number }) {
  const router = useRouter()
  const [v, setV] = useState<StoryInput>(initial ?? EMPTY)
  const [preview, setPreview] = useState<string | null>(initial?.coverKey ?? null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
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
      const key = await uploadFile('cover', file, imageRemaining, storyId)
      set('coverKey', key)
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = URL.createObjectURL(file)
      setPreview(blobRef.current)
    } catch (e) { setErrors((x) => ({ ...x, cover: errText(e) })) }
    setUploading(false)
  }

  async function submit() {
    if (uploading) return
    const f: Record<string, string> = {}
    if (!v.title.trim()) f.title = 'Nhập tên truyện'
    if (v.genres.length < 1) f.genres = 'Chọn 1–4 thể loại'
    setErrors(f)
    if (Object.keys(f).length) return
    setBusy(true)
    try {
      const d = await apiFetch(storyId ? `/api/v1/author/stories/${storyId}` : '/api/v1/author/stories', storyDetailSchema, { method: storyId ? 'PATCH' : 'POST', body: JSON.stringify(v) })
      router.push(`/tac-gia/truyen/${d.id}`)
      router.refresh()
    } catch (e) {
      setErrors(e instanceof ApiClientError && e.fields ? e.fields : { form: errText(e) })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="grid gap-2 px-4 pt-2 pb-6">
      <div className="flex items-end gap-3">
        <div className="relative w-[120px]">
          {preview ? <Cover src={preview} className="w-full" /> : <div className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-bd p-2 text-center text-[13px] text-mu"><UploadSimple size={22} aria-hidden />Chưa có bìa<small className="text-[11px]">Tỉ lệ 3:4, tối đa 2MB</small></div>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Chọn ảnh bìa" onChange={(e) => { void pickCover(e.target.files?.[0]); e.target.value = '' }} />
        <Button type="button" variant="outline" className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11" onClick={() => fileRef.current?.click()}><UploadSimple size={14} aria-hidden />{preview ? 'Đổi ảnh bìa' : 'Tải ảnh bìa'}</Button>
      </div>
      {errors.cover && <p role="alert" className="text-[13px] text-destructive">{errors.cover}</p>}

      <Label htmlFor="sf-t" className="mt-2">Tên truyện</Label>
      <Input id="sf-t" className={FIELD} value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="Nhập tên truyện" aria-invalid={!!errors.title} />
      {errors.title && <p role="alert" className="text-[13px] text-destructive">{errors.title}</p>}

      <div className="grid gap-x-4 gap-y-2 md:grid-cols-2">
        <div className="grid gap-2"><Label>Loại truyện</Label><Segmented label="Loại truyện" value={v.type} onChange={(x) => set('type', x)} options={[{ value: 'text', label: 'Tiểu thuyết' }, { value: 'comic', label: 'Truyện tranh' }]} /></div>
        <div className="grid gap-2"><Label>Nguồn</Label><Segmented label="Nguồn" value={v.translated ? 'dich' : 'sang'} onChange={(x) => set('translated', x === 'dich')} options={[{ value: 'sang', label: 'Sáng tác' }, { value: 'dich', label: 'Truyện dịch' }]} /></div>
      </div>

      <Label className="mt-2">Thể loại <span className="font-normal text-mu">(tối đa 4)</span></Label>
      <div className="flex flex-wrap gap-2">
        {genres.map((g) => <Chip key={g.slug} data-testid="genre-chip" selected={v.genres.includes(g.slug)} onClick={() => toggle(g.slug)}>{g.name}</Chip>)}
      </div>
      {errors.genres && <p role="alert" className="text-[13px] text-destructive">{errors.genres}</p>}

      <Label className="mt-2">Trạng thái</Label>
      <div className="max-w-xs"><Segmented label="Trạng thái" value={v.status} onChange={(x) => set('status', x)} options={[{ value: 'ongoing', label: 'Đang ra' }, { value: 'completed', label: 'Hoàn thành' }]} /></div>

      <Label htmlFor="sf-d" className="mt-2">Giới thiệu</Label>
      <Textarea id="sf-d" rows={5} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="Vài dòng giới thiệu nội dung truyện" />
      {errors.form && <p role="alert" className="text-[13px] text-destructive">{errors.form}</p>}

      <div className="mt-3 flex justify-end gap-2">
        <Button asChild variant="outline" className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11"><Link href={storyId ? `/tac-gia/truyen/${storyId}` : '/tac-gia'}>Hủy</Link></Button>
        <Button type="submit" disabled={busy || uploading} className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11">{storyId ? 'Lưu thay đổi' : 'Tạo truyện'}</Button>
      </div>
    </form>
  )
}
