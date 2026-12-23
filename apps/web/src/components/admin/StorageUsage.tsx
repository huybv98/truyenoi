import type { StorageUsage as Usage, UploadKind } from '@truyenoi/api/types'
import { formatGb as gb, r2UsedBytes, usageLevel } from '@/lib/admin'

const BLOCKED: Record<UploadKind, string> = { cover: 'ảnh bìa', page: 'ảnh trang truyện', audio: 'audio', banner: 'banner', avatar: 'ảnh đại diện' }
const nf = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 0 })

function Meter({ label, text, used, limit }: { label: string; text: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100))
  const warn = usageLevel(used, limit) === 'warn'
  return (
    <div className="mt-3">
      <div className="flex justify-between gap-3 text-body tabular-nums"><span>{label}</span><b className={warn ? 'whitespace-nowrap text-destructive' : 'whitespace-nowrap'}>{text}</b></div>
      {/* Warn colour reuses the destructive token: the theme has no separate warning token. */}
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-1.5 overflow-hidden rounded-full bg-sf2">
        <div className={`h-full ${warn ? 'bg-destructive' : 'bg-acb'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function StorageUsage({ usage }: { usage: Usage }) {
  const { r2, db, workerRequestsToday: w, blocked } = usage
  const r2Used = r2UsedBytes(r2)
  return (
    <section className="mt-4 rounded-2xl border border-line bg-sf p-4 shadow-3" aria-labelledby="storage-h">
      <h2 id="storage-h" className="text-base font-bold">Dung lượng gói miễn phí</h2>
      <Meter label={`Cloudflare R2 (ảnh ${gb(r2.imageBytes)} + audio ${gb(r2.audioBytes)} + sao lưu ${gb(r2.backupBytes)})`} text={`${gb(r2Used)} / ${gb(r2.limitBytes)}`} used={r2Used} limit={r2.limitBytes} />
      <Meter label="Database (Neon)" text={`${gb(db.usedBytes)} / ${gb(db.limitBytes)}`} used={db.usedBytes} limit={db.limitBytes} />
      <Meter label="Lượt tải ảnh và audio hôm nay (Worker)" text={`${nf(w.used)} / ${nf(w.limit)}`} used={w.used} limit={w.limit} />
      {blocked.length > 0 && <p role="status" className="mt-2 text-body text-destructive">Đang chặn upload: {blocked.map((k) => BLOCKED[k]).join(', ')}.</p>}
    </section>
  )
}
