import { formatGb } from '@/lib/admin'
import type { Quota } from '@truyenoi/api/types'

const GB = 1024 ** 3
const MB = 1024 ** 2

export function formatQuota({ usedBytes, limitBytes }: Quota): string {
  if (limitBytes >= GB) return `${formatGb(usedBytes)} / ${formatGb(limitBytes)}`
  const n = (b: number) => (b / MB).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  return `${n(usedBytes)} / ${n(limitBytes)} MB`
}

function Bar({ label, quota }: { label: string; quota: Quota }) {
  const pct = Math.min(100, Math.round((quota.usedBytes / Math.max(1, quota.limitBytes)) * 100))
  return (
    <div className="mt-2">
      <div className="flex justify-between text-body tabular-nums"><span>{label}</span><b className="whitespace-nowrap">{formatQuota(quota)}</b></div>
      <div role="progressbar" aria-label={`Dung lượng ${label}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-1.5 overflow-hidden rounded-full bg-sf2">
        <div className="h-full bg-acb" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function QuotaBars({ image, audio }: { image: Quota; audio: Quota }) {
  return (
    <div className="col-span-3 rounded-2xl border border-line bg-sf p-4 shadow-3 md:col-span-1">
      <span className="text-xs text-mu">Dung lượng đã dùng</span>
      <Bar label="Ảnh" quota={image} />
      <Bar label="Audio" quota={audio} />
    </div>
  )
}
