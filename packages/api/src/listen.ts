export const RATES = [1, 1.25, 1.5, 2, 0.75] as const
export type Rate = (typeof RATES)[number]
export const TIMERS = ['off', 15, 30, 60, 'chapter'] as const
export type Timer = (typeof TIMERS)[number]
export const TIMER_LABEL: Record<string, string> = { off: 'Tắt', 15: "15'", 30: "30'", 60: "60'", chapter: 'Hết chương' }

/** What one press goes back or on. */
export const SKIP_SEC = 15
/** While it plays, the place goes to the server this often. */
export const LISTEN_SAVE_MS = 10_000
export const LISTEN_ERROR = { audio: 'Không phát được audio', next: 'Không tải được chương sau' } as const

export const nextRate = (r: number): Rate => RATES[(RATES.indexOf(r as Rate) + 1) % RATES.length]
export const nextTimer = (t: Timer): Timer => TIMERS[(TIMERS.indexOf(t) + 1) % TIMERS.length]

// Whether the page moves on after a chapter ends. "chapter" timer means stop here.
export function afterEnded(n: number, total: number, timer: Timer): { action: 'next'; n: number } | { action: 'stop' } {
  return timer === 'chapter' || n >= total ? { action: 'stop' } : { action: 'next', n: n + 1 }
}
