'use client'

import { ArrowLeft, ArrowRight, FileZip, Trash, UploadSimple } from '@phosphor-icons/react'
import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { MAX_CHAPTER_PAGES } from '@truyenoi/api/schemas'
import { Button } from '@/components/ui/button'
import { compressImage } from './compress'
import { errText, uploadFile } from './uploadFile'
import { readZipPages } from './zipPages'

export type PageItem = { key: string; src: string }

// disabled: the parent is saving, so the page list must not change under the request.
// onChange takes an updater: an upload batch ends long after it started, so it appends to the list as it is then.
// onBusyChange: the parent must not save while pages are still uploading.
export function PageUploader({ pages, onChange, remainingBytes, storyId, disabled = false, onBusyChange }: { pages: PageItem[]; onChange: Dispatch<SetStateAction<PageItem[]>>; remainingBytes: number; storyId: string; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const zipRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusyFlag] = useState(false)
  const setBusy = (b: boolean) => { setBusyFlag(b); onBusyChange?.(b) }
  const [waiting, setWaiting] = useState(false)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  // While a batch uploads, the list is frozen: the batch's page limit was counted against it.
  const frozen = busy || disabled

  async function add(files: File[]) {
    setBusy(true)
    let left = remainingBytes
    const added: PageItem[] = []
    const notes = files.filter((x) => !x.type.startsWith('image/')).map((x) => `${x.name}: chỉ nhận tệp ảnh`)
    const images = files.filter((x) => x.type.startsWith('image/'))
    const room = Math.max(0, MAX_CHAPTER_PAGES - pages.length)
    if (images.length > room) notes.push(`Chương tối đa ${MAX_CHAPTER_PAGES} trang, đã bỏ qua ${images.length - room} ảnh.`)
    for (const f of images.slice(0, room)) {
      try {
        const blob = await compressImage(f, 'page')
        const key = await uploadFile('page', blob, left, storyId, () => setWaiting(true))
        setWaiting(false)
        left -= blob.size
        added.push({ key, src: URL.createObjectURL(blob) })
      } catch (e) { notes.push(`${f.name}: ${errText(e)}`); break }
    }
    setError(notes.join(' '))
    onChange((cur) => [...cur, ...added])
    setBusy(false)
    setWaiting(false)
  }

  // The zip's images take the same compress-and-upload path as picked files, page limit and quota included.
  async function addZip(f: File | undefined) {
    if (!f) return
    setBusy(true)
    setError('')
    try { await add(await readZipPages(f)) } catch (e) { setError(errText(e)); setBusy(false) }
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return
    const next = [...pages]
    next.splice(to, 0, next.splice(from, 1)[0])
    onChange(next)
  }

  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">Ảnh trang truyện</span>
      <input ref={ref} type="file" accept="image/*" multiple hidden aria-label="Chọn ảnh trang" onChange={(e) => { void add(Array.from(e.target.files ?? [])); e.target.value = '' }} />
      <input ref={zipRef} type="file" accept=".zip,application/zip" hidden aria-label="Chọn tệp zip" onChange={(e) => { void addZip(e.target.files?.[0]); e.target.value = '' }} />
      <div
        onDragOver={(e) => { if (dragFrom === null && !frozen) e.preventDefault() }}
        onDrop={(e) => { if (dragFrom === null && !frozen) { e.preventDefault(); void add(Array.from(e.dataTransfer.files)) } }}
        className="rounded-2xl border-2 border-dashed border-bd bg-sf p-4 text-center text-sm text-mu"
      >
        <UploadSimple size={22} aria-hidden className="mx-auto" />
        <div className="mt-1.5">Kéo thả ảnh vào đây hoặc{' '}
          <button type="button" disabled={busy || disabled} onClick={() => ref.current?.click()} className="min-h-11 px-1 font-bold text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11">{busy ? (waiting ? 'Đang chờ máy chủ…' : 'Đang tải lên…') : 'chọn tệp'}</button>
        </div>
        <div className="text-xs">Mỗi ảnh tối đa 1MB sau khi chuyển WebP.</div>
        <Button type="button" variant="outline" size="sm" className="mt-2" disabled={busy || disabled} onClick={() => zipRef.current?.click()}><FileZip aria-hidden />Nhập từ zip</Button>
        <div className="mt-1 text-xs">Một tệp zip mỗi chương, tối đa 200MB; ảnh sắp theo tên tệp.</div>
      </div>
      {error && <p role="alert" className="text-body text-destructive">{error}</p>}
      {pages.length > 0 && (
        <>
          <ul className="grid grid-cols-3 gap-2 md:grid-cols-5">
            {pages.map((p, i) => (
              <li
                key={p.key}
                draggable={!frozen}
                data-testid="page-item"
                onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(i)); setDragFrom(i) }}
                onDragEnd={() => setDragFrom(null)}
                onDragOver={(e) => { if (dragFrom !== null && !frozen) e.preventDefault() }}
                onDrop={(e) => { e.preventDefault(); if (dragFrom !== null && !frozen) move(dragFrom, i); setDragFrom(null) }}
                className="relative overflow-hidden rounded-xl border border-line bg-sf shadow-1"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
                <img src={p.src} alt={`Trang ${i + 1}`} className="aspect-[3/4] w-full cursor-grab object-cover" />
                <span className="absolute top-1 left-1 rounded-sm bg-black/60 px-1.5 text-xs text-white">{i + 1}</span>
                <div className="grid grid-cols-2 gap-0.5 p-0.5">
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-full md:h-9 md:pointer-coarse:h-11" aria-label={`Chuyển trang ${i + 1} sang trái`} disabled={frozen || i === 0} onClick={() => move(i, i - 1)}><ArrowLeft size={16} aria-hidden /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-full md:h-9 md:pointer-coarse:h-11" aria-label={`Chuyển trang ${i + 1} sang phải`} disabled={frozen || i === pages.length - 1} onClick={() => move(i, i + 1)}><ArrowRight size={16} aria-hidden /></Button>
                  <Button type="button" variant="ghost" size="icon" className="col-span-2 h-11 w-full md:h-9 md:pointer-coarse:h-11" aria-label={`Xóa trang ${i + 1}`} disabled={frozen} onClick={() => { if (p.src.startsWith('blob:')) URL.revokeObjectURL(p.src); onChange(pages.filter((_, j) => j !== i)) }}><Trash size={16} aria-hidden /></Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="text-xs text-mu">{pages.length} trang · kéo để sắp xếp lại, hoặc dùng nút mũi tên.</div>
        </>
      )}
    </div>
  )
}
