// Scheduled publishing rules, shared by the chapter form and the author service so both give the same message.
export const SCHEDULE_MIN_MS = 5 * 60_000
export const SCHEDULE_MAX_MS = 90 * 86_400_000
// Vietnam has no daylight saving time, so its wall clock is always UTC + 7 hours.
const VN_MS = 7 * 3_600_000

// A datetime-local value ("2026-12-14T08:00") read as Vietnam time, whatever zone the device is set to.
export function fromVnInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null
  const t = Date.parse(`${v}:00+07:00`)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}
export const toVnInput = (iso: string): string => new Date(Date.parse(iso) + VN_MS).toISOString().slice(0, 16)
// "08:00 14/12" in Vietnam time; built by hand because toLocaleString output differs between browsers.
export const vnShort = (iso: string): string => { const s = toVnInput(iso); return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}` }

export function scheduleError(at: string, now: number): string | null {
  const t = Date.parse(at)
  if (Number.isNaN(t)) return 'Giờ hẹn không hợp lệ'
  if (t - now < SCHEDULE_MIN_MS) return 'Chọn giờ sau hiện tại ít nhất 5 phút'
  if (t - now > SCHEDULE_MAX_MS) return 'Chỉ hẹn trong vòng 90 ngày'
  return null
}
