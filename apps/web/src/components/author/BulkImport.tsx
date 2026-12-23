'use client'

import { FileArrowUp } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { authorChapterSchema } from '@truyenoi/api/schemas'
import { useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { BULK_FILE_MAX, fileText, splitChapters, splitParagraphs } from './chapterFile'
import { errText } from './uploadFile'

// The create endpoint is called once per chapter (rate limits and checks stay as they are), so one run is capped.
const MAX_PER_RUN = 500

interface Row { key: number; n: number; title: string; text: string; words: number; note: string; checked: boolean; state: 'new' | 'done' | 'error'; error: string }

const stem = (name: string) => name.replace(/\.[^.]+$/, '')

function buildRows(files: { name: string; chapters: ReturnType<typeof splitChapters> }[], existing: number[]): Row[] {
  // Unnumbered parts go after every number in use, so they never take a real chapter's number.
  let top = Math.max(0, ...existing, ...files.flatMap((f) => f.chapters.map((c) => c.n ?? 0)))
  const have = new Set(existing)
  const seen = new Set<number>()
  const rows: Row[] = []
  for (const f of files) {
    f.chapters.forEach((c, i) => {
      const n = c.n ?? ++top
      // Only the first part can lack a heading; when headings follow, it is a preface rather than a chapter.
      const preface = c.n === null && i === 0 && f.chapters.length > 1
      const note = preface ? 'Phần trước chương đầu tiên' : have.has(n) ? 'Trùng chương đã có' : seen.has(n) ? 'Trùng số trong tệp' : !c.text ? 'Không có nội dung' : ''
      seen.add(n)
      const title = c.title ?? (c.n === null ? stem(f.name) : `Chương ${n}`)
      rows.push({ key: rows.length, n, title, text: c.text, words: c.text ? c.text.split(/\s+/).length : 0, note, checked: !note, state: 'new', error: '' })
    })
  }
  return rows
}

const failText = (e: unknown) => (e instanceof ApiClientError ? (e.fields && Object.values(e.fields)[0]) || e.message : errText(e))

export function BulkImport({ storyId, existing }: { storyId: string; existing: number[] }) {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[]>([])
  // Numbers in use: the server's list from page load plus what this page created since, so a re-pick flags them too.
  const [known, setKnown] = useState(existing)
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [reading, setReading] = useState(false)
  const [run, setRun] = useState<{ done: number; total: number } | null>(null)
  const busy = reading || run !== null
  const selected = rows.filter((r) => r.checked && r.state !== 'done')
  const update = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  async function pick(files: File[]) {
    if (!files.length) return
    setReading(true)
    const read: Parameters<typeof buildRows>[0] = []
    const errors: string[] = []
    for (const f of files) {
      try { read.push({ name: f.name, chapters: splitChapters(await fileText(f, BULK_FILE_MAX)) }) } catch (e) { errors.push(`${f.name}: ${errText(e)}`) }
    }
    setFileErrors(errors)
    setRows(buildRows(read, known))
    setReading(false)
  }

  async function create() {
    const todo = selected
    let ok = 0
    setRun({ done: 0, total: todo.length })
    // One at a time: the order of creation is the order shown, and a failure stays on its own row.
    for (const [i, r] of todo.entries()) {
      try {
        await apiFetch(`/api/v1/author/stories/${storyId}/chapters`, authorChapterSchema, { method: 'POST', body: JSON.stringify({ n: r.n, title: r.title, paragraphs: splitParagraphs(r.text) }) })
        update(r.key, { state: 'done', checked: false, error: '' })
        setKnown((k) => [...k, r.n])
        ok++
      } catch (e) {
        update(r.key, { state: 'error', error: failText(e) })
      }
      setRun({ done: i + 1, total: todo.length })
    }
    setRun(null)
    toast(ok === todo.length ? `Đã tạo ${ok} chương nháp` : `Đã tạo ${ok} chương nháp, ${todo.length - ok} chương lỗi`, ok === todo.length ? undefined : 'error')
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><FileArrowUp aria-hidden />{reading ? 'Đang đọc tệp…' : 'Chọn tệp'}</Button>
        <input ref={input} type="file" multiple hidden aria-label="Chọn tệp truyện" accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { void pick(Array.from(e.target.files ?? [])); e.target.value = '' }} />
        <span className="text-xs text-mu">TXT hoặc DOCX, mỗi tệp tối đa 20MB. Mỗi dòng “Chương N: Tên” bắt đầu một chương.</span>
      </div>
      {fileErrors.length > 0 && <p role="alert" className="text-body text-destructive">{fileErrors.join(' ')}</p>}
      {rows.length > 0 && (
        <>
          <div className="flex items-baseline justify-between text-sm"><b>{rows.length} chương</b><span className="text-xs text-mu">{selected.length} đã chọn</span></div>
          <ul className="rounded-2xl border border-line bg-sf px-3.5 shadow-1">
            {rows.map((r) => (
              <li key={r.key} data-testid="import-row" className="border-t border-bd first:border-t-0">
                {/* The whole row is the label, so the touch target is the row, not the small box. */}
                <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
                  <Checkbox aria-label={`Chọn chương ${r.n}`} checked={r.checked} disabled={busy || r.state === 'done'} onCheckedChange={(v) => update(r.key, { checked: v === true })} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">Chương {r.n}: {r.title}</b>
                    <span className="text-xs text-mu">{r.words.toLocaleString('vi-VN')} chữ</span>
                    {r.state === 'done' ? <span className="ml-2 text-xs font-semibold text-ac">Đã tạo</span>
                      : r.error ? <span className="ml-2 text-xs text-destructive">{r.error}</span>
                        : r.note && <span className="ml-2 text-xs text-destructive">{r.note}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {run && <Progress value={(run.done / run.total) * 100} aria-label={`Đã tạo ${run.done}/${run.total} chương`} className="h-2" />}
          {selected.length > MAX_PER_RUN && <p className="text-body text-destructive">Tối đa {MAX_PER_RUN} chương mỗi lần</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline"><Link href={`/tac-gia/truyen/${storyId}`}>Về trang quản lý truyện</Link></Button>
            <Button type="button" className="ml-auto" disabled={busy || selected.length === 0 || selected.length > MAX_PER_RUN} aria-busy={run !== null || undefined} onClick={() => void create()}>
              {run ? `Đang tạo ${run.done}/${run.total}…` : `Tạo ${selected.length} chương nháp`}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
