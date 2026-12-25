import type { Timer } from '@truyenoi/api/listen'

const LAST_SEC = 60

/**
 * Whether the next chapter joins the phone's list now: as soon as this one plays. Until it is there, the button for it on the
 * lock screen does nothing, and without it the sound stops at the end of the chapter while the app is in the background.
 */
export function shouldQueueNext({ timeSec, nextN, queued, timer }: { timeSec: number; durationSec: number; nextN: number | null; queued: boolean; timer: Timer }): boolean {
  return timeSec > 0 && nextN !== null && !queued && timer !== 'chapter'
}

/** Close enough to the end to ask a second time for a chapter that could not be loaded. */
export const nearEnd = (timeSec: number, durationSec: number): boolean => durationSec - timeSec < LAST_SEC

/** By the clock: JavaScript's own timers stand still in the background. */
export const timerExpired = (endsAt: number | null, now: number): boolean => endsAt !== null && now >= endsAt
