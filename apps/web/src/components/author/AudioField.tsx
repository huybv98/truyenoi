'use client'

import { Headphones, UploadSimple } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { formatDuration } from '@truyenoi/api/format'
import { LIMITS } from '@truyenoi/api/upload'
import { Button } from '@/components/ui/button'
import { compressAudio, MAX_AUDIO_SEC, readDuration } from './compress'
import { errText, uploadFile } from './uploadFile'

// existing=true means already stored on the chapter, so saving must not PUT it again.
export type AudioDraft = { key: string; name: string; durationSec: number; sizeBytes: number; existing: boolean }

const MB = 1024 ** 2

// disabled: the parent is saving, so the attached file must not change under the request.
// storyId: the upload is billed to the story's owner, which is who the server checks when the key is attached.
// onBusyChange: the parent must not save while the new file is still compressing or uploading.
export function AudioField({ value, onChange, remainingBytes, storyId, disabled = false, onBusyChange }: { value: AudioDraft | null; onChange: (v: AudioDraft | null) => void; remainingBytes: number; storyId: string; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  // Empty when idle, otherwise the step in progress (compressing a long chapter takes a while).
  const [busy, setBusyText] = useState('')
  const setBusy = (b: string) => { setBusyText(b); onBusyChange?.(b !== '') }

  async function pick(file: File | undefined) {
    if (!file) return
    if (!/\.(mp3|m4a|wav)$/i.test(file.name)) { setError('Chỉ nhận tệp MP3, M4A hoặc WAV'); return }
    setError(''); setBusy('Đang nén…')
    try {
      // The replaced file's bytes are freed once saved, so they count toward what is available.
      const remaining = remainingBytes + (value?.existing ? value.sizeBytes : 0)
      const durationSec = await readDuration(file)
      if (durationSec > MAX_AUDIO_SEC) throw new Error(`Audio dài quá ${Math.floor(MAX_AUDIO_SEC / 60)} phút, vượt ${LIMITS.audio / 1024 ** 2}MB sau khi nén`)
      const mp3 = await compressAudio(file)
      setBusy('Đang tải lên…')
      const key = await uploadFile('audio', mp3, remaining, storyId)
      onChange({ key, name: file.name.replace(/\.[^.]+$/, '.mp3'), durationSec, sizeBytes: mp3.size, existing: false })
    } catch (e) { setError(errText(e)) }
    setBusy('')
  }

  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">Tệp audio <span className="font-normal text-mu">(không bắt buộc)</span></span>
      <input ref={ref} type="file" accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav" hidden aria-label="Chọn tệp audio" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {value ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-sf p-3 shadow-1">
          <Headphones size={18} aria-hidden />
          <div className="min-w-0 flex-1"><b className="block truncate text-sm">{value.name}</b><div className="text-xs text-mu">{formatDuration(value.durationSec)} · {(value.sizeBytes / MB).toFixed(1)} MB</div></div>
          <Button type="button" variant="outline" disabled={!!busy || disabled} onClick={() => ref.current?.click()}>{busy || 'Đổi tệp'}</Button>
          <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange(null)}>Xóa</Button>
        </div>
      ) : (
        <button type="button" disabled={!!busy || disabled} onClick={() => ref.current?.click()} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-bd bg-sf p-4 text-center text-sm text-mu focus-visible:outline-2 focus-visible:outline-ac">
          <UploadSimple size={22} aria-hidden />
          <span>{busy || <>Chọn <b className="text-ac">tệp audio</b> của chương</>}</span>
          <small className="text-xs">MP3, M4A hoặc WAV. Sau khi nén tối đa 30MB.</small>
        </button>
      )}
      <p className="text-xs text-mu">Hạn mức audio còn {(remainingBytes / MB).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} MB.</p>
      {error && <p role="alert" className="text-body text-destructive">{error}</p>}
    </div>
  )
}
