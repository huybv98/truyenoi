import { afterEnded, nextRate, nextTimer, RATES, TIMERS } from '@/components/listen/useSleepTimer'

it('vòng tốc độ', () => { expect(nextRate(2)).toBe(0.75); expect(nextRate(0.75)).toBe(1); expect(RATES).toEqual([1, 1.25, 1.5, 2, 0.75]) })
it('vòng hẹn giờ', () => {
  expect(TIMERS).toEqual(['off', 15, 30, 60, 'chapter'])
  expect(nextTimer('off')).toBe(15); expect(nextTimer(60)).toBe('chapter'); expect(nextTimer('chapter')).toBe('off')
})
it('hết chương thì sang chương sau', () => { expect(afterEnded(305, 500, 'off')).toEqual({ action: 'next', n: 306 }) })
it('chương cuối thì dừng', () => { expect(afterEnded(500, 500, 'off')).toEqual({ action: 'stop' }) })
it('hẹn giờ hết chương thì dừng', () => { expect(afterEnded(305, 500, 'chapter')).toEqual({ action: 'stop' }) })
