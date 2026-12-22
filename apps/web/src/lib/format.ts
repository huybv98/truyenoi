export function formatCount(n: number): string {
  // 999500+ would round to "1000k", so switch to M one step early
  if (n >= 999_500) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
  if (n >= 1000) return Math.round(n / 1e3) + 'k'
  return String(n)
}

const p2 = (x: number) => String(x).padStart(2, '0')

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec)) return '—'
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${p2(m)}:${p2(s % 60)}` : `${p2(m)}:${p2(s % 60)}`
}

export function timeAgo(iso: string, now: Date): string {
  const diff = now.getTime() - new Date(iso).getTime()
  if (!Number.isFinite(diff)) return ''
  const min = Math.max(0, Math.floor(diff / 60000))
  if (min < 60) return `${min} phút`
  if (min < 1440) return `${Math.floor(min / 60)} giờ`
  return `${Math.floor(min / 1440)} ngày`
}

// First letters of the first two words; split on any whitespace run so double spaces never yield undefined.
export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
}
