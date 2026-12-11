'use client'

import { Headphones, UploadSimple } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { formatDuration } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { errText, uploadFile } from './uploadFile'

// existing=true means already stored on the chapter, so saving must not PUT it again.
export type AudioDraft = { key: string; name: string; durationSec: number; sizeBytes: number; existing: boolean }

const MB = 1024 ** 2

function readDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const a = new Audio()
    const done = () => { URL.revokeObjectURL(url); a.removeAttribute('src') }
    a.onloadedmetadata = () => { done(); resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0) }
    a.onerror = () => { done(); reject(new Error('Không đọc được tệp audio')) }
    a.src = url
  })
}

export function AudioField({ value, onChange, remainingBytes }: { value: AudioDraft | null; onChange: (v: AudioDraft | null) => void; remainingBytes: number }) {
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function pick(file: File | undefined) {
    if (!file) return
    if (!/\.(mp3|m4a|wav)$/i.test(file.name)) { setError('Chỉ nhận tệp MP3, M4A hoặc WAV'); return }
    setError(''); setBusy(true)
    try {
      // The replaced file's bytes are freed once saved, so they count toward what is available.
      const remaining = remainingBytes + (value?.existing ? value.sizeBytes : 0)
      const durationSec = await readDuration(file)
      const key = await uploadFile('audio', file, remaining)
      onChange({ key, name: file.name, durationSec, sizeBytes: file.size, existing: false })
    } catch (e) { setError(errText(e)) }
    setBusy(false)
  }

  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">Tệp audio <span className="font-normal text-mu">(không bắt buộc)</span></span>
      <input ref={ref} type="file" accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav" hidden aria-label="Chọn tệp audio" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {value ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-bd p-3">
          <Headphones size={18} aria-hidden />
          <div className="min-w-0 flex-1"><b className="block truncate text-sm">{value.name}</b><div className="text-xs text-mu">{formatDuration(value.durationSec)} · {(value.sizeBytes / MB).toFixed(1)} MB</div></div>
          <Button type="button" variant="outline" disabled={busy} className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11" onClick={() => ref.current?.click()}>Đổi tệp</Button>
          <Button type="button" variant="outline" className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11" onClick={() => onChange(null)}>Xóa</Button>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-bd p-4 text-center text-sm text-mu focus-visible:outline-2 focus-visible:outline-ac">
          <UploadSimple size={22} aria-hidden />
          <span>{busy ? 'Đang tải lên…' : <>Chọn <b className="text-ac">tệp audio</b> của chương</>}</span>
          <small className="text-xs">MP3, M4A hoặc WAV. Sau khi nén tối đa 30MB.</small>
        </button>
      )}
      <p className="text-xs text-mu">Hạn mức audio còn {(remainingBytes / MB).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} MB.</p>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </div>
  )
}
