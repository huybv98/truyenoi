'use client'

import { FileArrowUp } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDeferredValue, useEffect, useRef, useState } from 'react'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { authorChapterSchema, chapterAudioSchema } from '@truyenoi/api/schemas'
import type { AuthorChapter, ChapterAudio, ChapterInput } from '@truyenoi/api/types'
import { fromVnInput, SCHEDULE_MAX_MS, SCHEDULE_MIN_MS, scheduleError, toVnInput, vnShort } from '@/lib/schedule'
import { Segmented } from '@/components/common/Segmented'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { z } from 'zod'
import { AudioField, type AudioDraft } from './AudioField'
import { readChapterFile, splitParagraphs } from './chapterFile'
import { ChapterPreview } from './ChapterPreview'
import { PageUploader, type PageItem } from './PageUploader'
import { PublishButton } from './PublishButton'
import { errText } from './uploadFile'
import { backupKey, sameDraft, useDraftBackup, useLeaveWarning } from './useDraftBackup'

export type ChapterFormProps = {
  storyId: string; storyTitle: string; type: 'text' | 'comic'
  // Present when editing an existing chapter.
  chapter?: { id: string; status: AuthorChapter['status']; scheduledAt?: string | null; audio: ChapterAudio | null }
  initial: ChapterInput
  // URLs of initial.pageKeys, same order: the form submits keys but previews URLs.
  pageUrls?: string[]
  imageRemaining: number; audioRemaining: number; startPreview?: boolean
}

const AUDIO_NAME = (n: number) => `chuong-${n}.mp3`
const two = (x: number) => String(x).padStart(2, '0')
// Built by hand: toLocaleString('vi-VN') output differs between browsers.
const savedAtText = (iso: string) => { const d = new Date(iso); return `${two(d.getHours())}:${two(d.getMinutes())}, ngày ${two(d.getDate())}/${two(d.getMonth() + 1)}` }

export function ChapterForm(p: ChapterFormProps) {
  const router = useRouter()
  const toast = useToast()
  const [mode, setMode] = useState<'edit' | 'preview'>(p.startPreview ? 'preview' : 'edit')
  const [n, setN] = useState(String(p.initial.n))
  const [title, setTitle] = useState(p.initial.title)
  const [text, setText] = useState((p.initial.paragraphs ?? []).join('\n\n'))
  const [pages, setPages] = useState<PageItem[]>((p.initial.pageKeys ?? []).map((key, i) => ({ key, src: p.pageUrls?.[i] ?? key })))
  const [audio, setAudio] = useState<AudioDraft | null>(p.chapter?.audio ? { key: p.chapter.audio.url, name: AUDIO_NAME(p.chapter.audio.n), durationSec: p.chapter.audio.durationSec, sizeBytes: p.chapter.audio.sizeBytes, existing: true } : null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [scheduleOn, setScheduleOn] = useState(p.chapter?.status === 'scheduled')
  const [when, setWhen] = useState(p.chapter?.scheduledAt ? toVnInput(p.chapter.scheduledAt) : '')
  // The picker's bounds, taken once when the form opens; the save re-checks against the clock at that moment.
  const [bounds] = useState(() => ({ min: toVnInput(new Date(Date.now() + SCHEDULE_MIN_MS).toISOString()), max: toVnInput(new Date(Date.now() + SCHEDULE_MAX_MS).toISOString()) }))
  // Which save is in flight: a draft save must not spin or announce the publish button.
  const [busy, setBusy] = useState<'draft' | 'publish' | null>(null)
  const [done, setDone] = useState(false)
  // After a half-failed "Đăng chương" (created, publish failed) a retry must not create a duplicate.
  const createdId = useRef<string | null>(null)
  // Blob URLs of freshly uploaded pages are kept for the preview; release them when the form unmounts.
  const pagesRef = useRef(pages)
  useEffect(() => { pagesRef.current = pages }, [pages])
  useEffect(() => () => { for (const x of pagesRef.current) if (x.src.startsWith('blob:')) URL.revokeObjectURL(x.src) }, [])
  const area = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState('')
  const [importing, setImporting] = useState(false)
  // A page or audio upload in flight: its key is not in the form yet, so saving now would drop it.
  const [uploading, setUploading] = useState(false)

  const num = Number(n)
  const paragraphs = splitParagraphs(text)
  // The preview may lag a keystroke behind; on phones it re-renders while hidden behind the Soạn tab.
  const previewParagraphs = splitParagraphs(useDeferredValue(text))
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const editing = !!p.chapter
  const published = p.chapter?.status === 'published'
  const backHref = `/tac-gia/truyen/${p.storyId}`
  // Text only: comic pages and audio are uploads that the cleanup cron removes if never attached.
  const backup = useDraftBackup(p.type === 'text' ? backupKey(p.storyId, p.chapter?.id) : null, { n, title, text }, { n: String(p.initial.n), title: p.initial.title, text: (p.initial.paragraphs ?? []).join('\n\n') })
  // Text fields are covered by the backup's own check; comic fields, pages and audio have no backup at all.
  const uploadsChanged = pages.map((x) => x.key).join('\n') !== (p.initial.pageKeys ?? []).join('\n') || (audio ? !audio.existing : !!p.chapter?.audio)
  const comicFieldsChanged = p.type === 'comic' && !sameDraft({ n, title, text: '' }, { n: String(p.initial.n), title: p.initial.title, text: '' })
  useLeaveWarning(uploadsChanged || comicFieldsChanged)
  // While saving or reading a file the fields are frozen, so what is sent, backed up or replaced is what the author sees.
  const locked = busy !== null || importing
  function restoreBackup() { const d = backup.restore(); setN(d.n); setTitle(d.title); setText(d.text) }

  function format(open: string, close = '') {
    const el = area.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e } = el
    let next: string
    if (!close) {
      // Quote marks the line, not the selection, because the reader treats "> " only at paragraph start.
      const ls = text.lastIndexOf('\n', s - 1) + 1
      next = text.slice(0, ls) + open + text.slice(ls)
    } else next = text.slice(0, s) + open + text.slice(s, e) + close + text.slice(e)
    setText(next)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + open.length, e + open.length) })
  }

  async function importFile(input: HTMLInputElement) {
    const f = input.files?.[0]
    // Reset so picking the same file again still fires change.
    input.value = ''
    if (!f) return
    setImportError('')
    setImporting(true)
    try {
      const got = await readChapterFile(f)
      if (text.trim() && !window.confirm('Thay nội dung hiện tại bằng nội dung tệp?')) return
      setText(got.text)
      if (!title.trim() && got.title) setTitle(got.title)
      // An existing chapter keeps its number: changing it is a separate, deliberate edit.
      if (!p.chapter && got.n !== null) setN(String(got.n))
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Không đọc được tệp này')
    } finally {
      setImporting(false)
    }
  }

  // Each button sets where the chapter ends up: draft, scheduled or published.
  async function save(mode: 'draft' | 'schedule' | 'publish') {
    // PublishButton stays clickable during a draft save, so a second save is refused here.
    if (busy) return
    if (uploading) { setErrors({ form: 'Đợi tải tệp xong rồi lưu' }); return }
    const f: Record<string, string> = {}
    if (!Number.isInteger(num) || num < 1) f.n = 'Số chương không hợp lệ'
    if (!title.trim()) f.title = 'Nhập tên chương'
    if (p.type === 'text' ? paragraphs.length === 0 : pages.length === 0) f.body = p.type === 'text' ? 'Nhập nội dung chương' : 'Thêm ít nhất một trang'
    const at = mode === 'schedule' ? fromVnInput(when) : null
    if (mode === 'schedule') { const e = at ? scheduleError(at, Date.now()) : 'Chọn ngày giờ đăng'; if (e) f.at = e }
    setErrors(f)
    if (Object.keys(f).length) { setMode('edit'); return }
    setBusy(mode === 'draft' ? 'draft' : 'publish')
    const body: ChapterInput = p.type === 'text' ? { n: num, title: title.trim(), paragraphs } : { n: num, title: title.trim(), pageKeys: pages.map((x) => x.key) }
    const json = (path: string, method: string, b?: unknown) => ({ path, method, body: b === undefined ? undefined : JSON.stringify(b) })
    const call = <T,>(c: ReturnType<typeof json>, schema: z.ZodType<T>) => apiFetch(c.path, schema, { method: c.method, body: c.body })
    try {
      let id = p.chapter?.id ?? createdId.current
      if (id) await call(json(`/api/v1/author/chapters/${id}`, 'PATCH', body), authorChapterSchema)
      else {
        id = (await call(json(`/api/v1/author/stories/${p.storyId}/chapters`, 'POST', body), authorChapterSchema)).id
        createdId.current = id
      }
      if (p.type === 'text') {
        if (audio && !audio.existing) {
          await call(json(`/api/v1/author/chapters/${id}/audio`, 'PUT', { key: audio.key, durationSec: audio.durationSec, sizeBytes: audio.sizeBytes }), chapterAudioSchema)
          // Stored now: a later save must not PUT it again, and leaving the page has nothing unsaved to warn about.
          setAudio((a) => a && a.key === audio.key ? { ...a, existing: true } : a)
        }
        else if (!audio && p.chapter?.audio) await call(json(`/api/v1/author/chapters/${id}/audio`, 'DELETE'), z.undefined())
      }
      if (mode === 'schedule') {
        await call(json(`/api/v1/author/chapters/${id}/schedule`, 'POST', { at }), authorChapterSchema)
        backup.clear()
        toast(`Đã hẹn đăng lúc ${vnShort(at!)}`)
        router.push(backHref)
        router.refresh()
        return
      }
      if (mode === 'draft') {
        if (p.chapter?.status === 'scheduled') await call(json(`/api/v1/author/chapters/${id}/schedule`, 'DELETE'), authorChapterSchema)
        backup.clear()
        toast('Đã lưu nháp')
        // A new draft moves to its edit page so the next save PATCHes instead of creating another.
        if (!p.chapter) router.replace(`/tac-gia/chuong/${id}/sua`)
        else router.refresh()
        setBusy(null)
        return
      }
      if (!published) await call(json(`/api/v1/author/chapters/${id}/publish`, 'POST'), authorChapterSchema)
      backup.clear()
      setDone(true)
      toast(editing ? 'Đã cập nhật chương' : 'Đã đăng chương')
      router.push(backHref)
      router.refresh()
    } catch (e) {
      if (!(e instanceof ApiClientError && e.fields)) toast(TOAST_FAILED, 'error')
      // The form shows one body field; the server names it paragraphs or pageKeys.
      const { paragraphs, pageKeys, n, title, at, ...rest } = e instanceof ApiClientError && e.fields ? e.fields : { form: errText(e) }
      // Fields with no input of their own (audio key, sizes) would render nowhere, so they join the form-level message.
      const form = Object.values(rest).join(' ')
      setErrors({ ...(n && { n }), ...(title && { title }), ...(at && { at }), ...(form && { form }), ...((paragraphs ?? pageKeys) && { body: (paragraphs ?? pageKeys)! }) })
      setMode('edit'); setBusy(null)
    }
  }

  const err = (k: string) => errors[k] && <p role="alert" className="text-body text-destructive">{errors[k]}</p>
  return (
    <div className="container-page">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h1 className="text-xl font-extrabold tracking-tight md:text-2xl">{editing ? `Sửa chương ${p.initial.n}` : 'Đăng chương mới'}</h1>
        <div className="w-56 md:hidden"><Segmented label="Chế độ" value={mode} onChange={setMode} options={[{ value: 'edit', label: 'Soạn' }, { value: 'preview', label: 'Xem trước' }]} /></div>
      </div>
      {/* Web shows editor and preview side by side; phones keep one of them, chosen by the tabs above. */}
      <div className="pt-3 md:grid md:grid-cols-2 md:items-start md:gap-6">
        <div data-testid="chapter-edit" className={`grid gap-2 ${mode === 'edit' ? '' : 'max-md:hidden'}`}>
          {backup.pending && (
            <div data-testid="draft-backup" className="flex flex-wrap items-center gap-2 rounded-xl bg-acs px-3 py-2 text-body text-ac">
              <p className="min-w-0 flex-1">Có bản chưa lưu lúc {savedAtText(backup.pending.savedAt)}.</p>
              <Button type="button" size="sm" onClick={restoreBackup}>Khôi phục</Button>
              <Button type="button" size="sm" variant="outline" onClick={backup.discard}>Bỏ</Button>
            </div>
          )}
          <div className="flex gap-3">
            <div className="w-24 flex-none"><Label htmlFor="cf-n">Số chương</Label><Input id="cf-n" inputMode="numeric" className="mt-1.5" value={n} readOnly={locked} onChange={(e) => setN(e.target.value)} aria-invalid={!!errors.n} />{err('n')}</div>
            <div className="min-w-0 flex-1"><Label htmlFor="cf-t">Tên chương</Label><Input id="cf-t" className="mt-1.5" value={title} readOnly={locked} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: Gió nổi" aria-invalid={!!errors.title} />{err('title')}</div>
          </div>
          {p.type === 'text' ? (
            <>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Label htmlFor="cf-body">Nội dung</Label>
                <span className="ml-auto text-xs text-mu">TXT hoặc DOCX, tối đa 5MB</span>
                <Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => fileInput.current?.click()}><FileArrowUp aria-hidden />Nhập từ tệp</Button>
                <input ref={fileInput} type="file" hidden aria-label="Chọn tệp chương" accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => void importFile(e.currentTarget)} />
              </div>
              {importError && <p role="alert" className="text-body text-destructive">{importError}</p>}
              <div className="overflow-hidden rounded-xl border border-line bg-sf shadow-1">
                <div className="flex items-center gap-1 border-b border-bd bg-sf2 px-1">
                  <Button type="button" variant="ghost" size="icon" className="font-bold" aria-label="In đậm" disabled={locked} onClick={() => format('**', '**')}>B</Button>
                  <Button type="button" variant="ghost" size="icon" className="italic" aria-label="In nghiêng" disabled={locked} onClick={() => format('*', '*')}>I</Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Trích dẫn" disabled={locked} onClick={() => format('> ')}>“”</Button>
                  <span className="ml-auto pr-2 text-xs text-mu tabular-nums">{words.toLocaleString('vi-VN')} chữ</span>
                </div>
                <Textarea id="cf-body" ref={area} rows={12} value={text} readOnly={locked} onChange={(e) => setText(e.target.value)} className="min-h-64 rounded-none border-0 leading-7 shadow-none" aria-invalid={!!errors.body} />
              </div>
              {err('body')}
              <AudioField value={audio} onChange={setAudio} remainingBytes={p.audioRemaining} storyId={p.storyId} disabled={locked} onBusyChange={setUploading} />
            </>
          ) : (
            <>
              <PageUploader pages={pages} onChange={setPages} remainingBytes={p.imageRemaining} storyId={p.storyId} disabled={locked} onBusyChange={setUploading} />
              {err('body')}
            </>
          )}
          <Label className="mt-2">Giá chương</Label>
          <div className="flex max-w-xs gap-1 rounded-lg bg-sf2 p-1">
            <button type="button" aria-pressed className="min-h-11 flex-1 rounded-md border border-line bg-sf text-body font-bold text-fg shadow-1 md:min-h-9 md:pointer-coarse:min-h-11">Miễn phí</button>
            <button type="button" disabled className="min-h-11 flex-1 rounded-md text-body font-semibold text-mu opacity-60 md:min-h-9 md:pointer-coarse:min-h-11">VIP (xu) <span className="rounded-sm bg-sf px-1 text-2xs">Sắp có</span></button>
          </div>
          {!published && (
            <div className="mt-2 grid gap-1">
              <div className="flex items-center gap-2.5">
                <Checkbox id="cf-sched" checked={scheduleOn} disabled={locked} onCheckedChange={(v) => setScheduleOn(v === true)} />
                {/* The label is the 44px touch target; the box alone is too small to tap. */}
                <Label htmlFor="cf-sched" className="min-h-11 flex-1 cursor-pointer md:min-h-9 md:pointer-coarse:min-h-11">Hẹn giờ đăng</Label>
              </div>
              {scheduleOn && (
                <div className="max-w-xs">
                  <Label htmlFor="cf-at">Giờ đăng (giờ Việt Nam)</Label>
                  <Input id="cf-at" type="datetime-local" className="mt-1.5" value={when} min={bounds.min} max={bounds.max} readOnly={locked} onChange={(e) => setWhen(e.target.value)} aria-invalid={!!errors.at} />
                  {err('at')}
                </div>
              )}
            </div>
          )}
          {err('form')}
        </div>
        <div data-testid="chapter-preview" role="region" aria-label="Bản xem trước" tabIndex={0} className={`rounded-2xl focus-visible:outline-2 focus-visible:outline-ac md:sticky md:top-20 md:max-h-[calc(100dvh-10rem)] md:overflow-y-auto ${mode === 'preview' ? '' : 'max-md:hidden'}`}>
          <ChapterPreview type={p.type} storyTitle={p.storyTitle} n={num || p.initial.n} title={title} paragraphs={previewParagraphs} pages={pages} />
        </div>
      </div>
      <div className="bleed sticky bottom-0 mt-4 flex flex-wrap items-center gap-2 border-t border-bd bg-sf py-3">
        {/* Narrow phones (360px) fit Hủy, Lưu nháp and Đăng chương on one row only with tighter button padding. */}
        <Button asChild variant="outline" className="max-md:px-3"><Link href={backHref}>Hủy</Link></Button>
        <div className="ml-auto flex items-center gap-2">
          {!published && <Button type="button" variant="outline" disabled={busy !== null || uploading} aria-busy={busy === 'draft' || undefined} onClick={() => void save('draft')} className="max-md:px-3">{busy === 'draft' ? 'Đang lưu…' : 'Lưu nháp'}</Button>}
          <PublishButton label={published ? 'Cập nhật chương' : scheduleOn ? 'Hẹn đăng' : 'Đăng chương'} busy={busy === 'publish'} done={done} onClick={() => void save(scheduleOn && !published ? 'schedule' : 'publish')} />
        </div>
      </div>
    </div>
  )
}
