import type { StorageUsage as Usage, UploadKind } from '@/lib/api/types'
import { usageLevel } from '@/lib/admin'

const BLOCKED: Record<UploadKind, string> = { cover: 'ảnh bìa', page: 'ảnh trang truyện', audio: 'audio' }
const nf = (n: number, digits = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits })
const gb = (bytes: number) => `${nf(bytes / 1e9)} GB`

function Meter({ label, text, used, limit }: { label: string; text: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100))
  const warn = usageLevel(used, limit) === 'warn'
  return (
    <div className="mt-3">
      <div className="flex justify-between gap-3 text-[13px] tabular-nums"><span>{label}</span><b className={warn ? 'text-destructive' : undefined}>{text}</b></div>
      {/* Warn colour reuses the destructive token: the theme has no separate warning token. */}
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-1.5 overflow-hidden rounded-full bg-sf2">
        <div className={`h-full ${warn ? 'bg-destructive' : 'bg-acb'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function StorageUsage({ usage }: { usage: Usage }) {
  const { r2, db, workerRequestsToday: w, blocked } = usage
  const r2Used = r2.imageBytes + r2.audioBytes
  return (
    <section className="mx-4 mt-3.5 rounded-xl bg-sf px-3.5 py-3" aria-labelledby="storage-h">
      <h2 id="storage-h" className="text-base font-bold">Dung lượng gói miễn phí</h2>
      <Meter label={`Cloudflare R2 (ảnh ${gb(r2.imageBytes)} + audio ${gb(r2.audioBytes)})`} text={`${gb(r2Used)} / ${gb(r2.limitBytes)}`} used={r2Used} limit={r2.limitBytes} />
      <Meter label="Database (Neon)" text={`${gb(db.usedBytes)} / ${gb(db.limitBytes)}`} used={db.usedBytes} limit={db.limitBytes} />
      <Meter label="Lượt tải ảnh và audio hôm nay (Worker)" text={`${nf(w.used, 0)} / ${nf(w.limit, 0)}`} used={w.used} limit={w.limit} />
      {blocked.length > 0 && <p role="status" className="mt-2 text-[13px] text-destructive">Đang chặn upload: {blocked.map((k) => BLOCKED[k]).join(', ')}.</p>}
    </section>
  )
}
